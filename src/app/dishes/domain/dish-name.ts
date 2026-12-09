import {
  NameProblem,
  isSameName,
  nameKey,
  normalizeName,
  validateName,
} from '../../shared/domain/names';

export const DISH_NAME_MAX_LENGTH = 80;

export type DishNameProblem = NameProblem;

/** The name as it is stored: trimmed, with inner whitespace collapsed to one space. */
export function normalizeDishName(raw: string): string {
  return normalizeName(raw);
}

/** Comparison key for uniqueness: normalized, lower-cased and without accents. */
export function dishNameKey(raw: string): string {
  return nameKey(raw);
}

export function isSameDishName(a: string, b: string): boolean {
  return isSameName(a, b);
}

/** Returns what is wrong with the name, or `null` when it is valid. */
export function validateDishName(raw: string): DishNameProblem | null {
  return validateName(raw, DISH_NAME_MAX_LENGTH);
}
