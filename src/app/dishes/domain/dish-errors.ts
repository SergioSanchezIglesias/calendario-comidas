import { DishLinesProblem } from './dish-lines';
import { DishNameProblem } from './dish-name';

/** Another dish already uses this name (ignoring case and accents). */
export class DuplicateDishNameError extends Error {
  constructor(readonly dishName: string) {
    super(`A dish named "${dishName}" already exists`);
    this.name = 'DuplicateDishNameError';
  }
}

/** The name is empty or too long. */
export class InvalidDishNameError extends Error {
  constructor(readonly problem: DishNameProblem) {
    super(`Invalid dish name: ${problem}`);
    this.name = 'InvalidDishNameError';
  }
}

/** The lines of the dish break a rule: none, a repeated ingredient, a bad quantity or unit. */
export class InvalidDishIngredientsError extends Error {
  constructor(readonly problem: DishLinesProblem) {
    super(`Invalid dish ingredients: ${problem}`);
    this.name = 'InvalidDishIngredientsError';
  }
}
