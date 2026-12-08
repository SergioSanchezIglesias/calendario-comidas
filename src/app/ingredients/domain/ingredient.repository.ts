import { Ingredient } from './ingredient';

/**
 * Storage port for ingredients. Implementations live in `infrastructure/`;
 * nothing here may depend on Tauri, Angular or browser APIs.
 */
export abstract class IngredientRepository {
  abstract list(): Promise<Ingredient[]>;
  abstract create(ingredient: Ingredient): Promise<void>;
  abstract update(ingredient: Ingredient): Promise<void>;
  abstract delete(id: string): Promise<void>;
}
