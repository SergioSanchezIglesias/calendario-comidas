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

/** What was attempted on an ingredient that dishes still use. */
export type BlockedIngredientChange = 'delete' | 'unit-type-change';

/** The ingredient cannot be deleted, nor change its unit type, while dishes use it. */
export class IngredientInUseError extends Error {
  constructor(
    readonly attempted: BlockedIngredientChange,
    readonly ingredientName: string,
    /** Names of the dishes that use the ingredient, sorted like the dish list. */
    readonly dishNames: readonly string[],
  ) {
    super(`The ingredient "${ingredientName}" is used by: ${dishNames.join(', ')}`);
    this.name = 'IngredientInUseError';
  }
}
