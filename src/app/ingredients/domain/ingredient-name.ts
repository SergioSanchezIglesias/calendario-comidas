import {
  NameProblem,
  isSameName,
  nameKey,
  normalizeName,
  validateName,
} from '../../shared/domain/names';

export const INGREDIENT_NAME_MAX_LENGTH = 60;

export type IngredientNameProblem = NameProblem;

/** The name as it is stored: trimmed, with inner whitespace collapsed to one space. */
export function normalizeIngredientName(raw: string): string {
  return normalizeName(raw);
}

/** Comparison key for uniqueness: normalized, lower-cased and without accents. */
export function ingredientNameKey(raw: string): string {
  return nameKey(raw);
}

export function isSameIngredientName(a: string, b: string): boolean {
  return isSameName(a, b);
}

/** Returns what is wrong with the name, or `null` when it is valid. */
export function validateIngredientName(raw: string): IngredientNameProblem | null {
  return validateName(raw, INGREDIENT_NAME_MAX_LENGTH);
}
