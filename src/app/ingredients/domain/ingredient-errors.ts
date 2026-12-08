import { IngredientNameProblem } from './ingredient-name';

/** Another ingredient already uses this name (ignoring case and accents). */
export class DuplicateIngredientNameError extends Error {
  constructor(readonly ingredientName: string) {
    super(`An ingredient named "${ingredientName}" already exists`);
    this.name = 'DuplicateIngredientNameError';
  }
}

/** The name is empty or too long. */
export class InvalidIngredientNameError extends Error {
  constructor(readonly problem: IngredientNameProblem) {
    super(`Invalid ingredient name: ${problem}`);
    this.name = 'InvalidIngredientNameError';
  }
}
