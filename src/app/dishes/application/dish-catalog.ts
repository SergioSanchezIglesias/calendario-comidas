import { Injectable, computed, inject, signal } from '@angular/core';
import { Ingredient } from '../../ingredients/domain/ingredient';
import { IngredientRepository } from '../../ingredients/domain/ingredient.repository';
import { Dish, DishIngredient } from '../domain/dish';
import {
  DuplicateDishNameError,
  InvalidDishIngredientsError,
  InvalidDishNameError,
} from '../domain/dish-errors';
import { validateDishLines } from '../domain/dish-lines';
import { isSameDishName, normalizeDishName, validateDishName } from '../domain/dish-name';
import { DishRepository } from '../domain/dish.repository';

const SAVE_FAILED = 'No se pudo guardar el plato';

/** Sorts by name alphabetically in Spanish, ignoring case and accents. */
export function byDishName(a: { name: string }, b: { name: string }): number {
  return a.name.localeCompare(b.name, 'es', { sensitivity: 'base' });
}

/**
 * The dish catalog.
 *
 * `create` and `update` reject with a domain error (`InvalidDishNameError`,
 * `DuplicateDishNameError`, `InvalidDishIngredientsError`) when the dish breaks a rule. Repository
 * failures never reject: they are exposed through `error` and the operation resolves to `false`.
 */
@Injectable()
export class DishCatalog {
  private readonly repository = inject(DishRepository);
  private readonly ingredientRepository = inject(IngredientRepository);
  private readonly stored = signal<readonly Dish[]>([]);

  /** Dishes sorted alphabetically, ignoring case and accents. */
  readonly dishes = computed(() => [...this.stored()].sort(byDishName));

  /** Message of the last repository failure, or `null` after a successful operation. */
  readonly error = signal<string | null>(null);

  async load(): Promise<void> {
    await this.attempt('No se pudieron cargar los platos', async () => {
      this.stored.set(await this.repository.list());
    });
  }

  async create(name: string, lines: readonly DishIngredient[]): Promise<boolean> {
    const acceptedName = this.acceptedName(name);
    return this.save(crypto.randomUUID(), acceptedName, lines, async (dish) => {
      await this.repository.create(dish);
      this.stored.update((items) => [...items, dish]);
    });
  }

  async update(id: string, name: string, lines: readonly DishIngredient[]): Promise<boolean> {
    const acceptedName = this.acceptedName(name, id);
    return this.save(id, acceptedName, lines, async (dish) => {
      await this.repository.update(dish);
      this.stored.update((items) => items.map((item) => (item.id === id ? dish : item)));
    });
  }

  async remove(id: string): Promise<boolean> {
    return this.attempt('No se pudo eliminar el plato', async () => {
      await this.repository.delete(id);
      this.stored.update((items) => items.filter((item) => item.id !== id));
    });
  }

  /** Returns the name to store, or throws the domain error for the rule it breaks. */
  private acceptedName(rawName: string, ownId?: string): string {
    const problem = validateDishName(rawName);
    if (problem) throw new InvalidDishNameError(problem);

    const name = normalizeDishName(rawName);
    const taken = this.stored().some((item) => item.id !== ownId && isSameDishName(item.name, name));
    if (taken) throw new DuplicateDishNameError(name);
    return name;
  }

  /**
   * Checks the lines against the current ingredient catalog and stores the dish.
   * Throws `InvalidDishIngredientsError` when the lines break a rule.
   */
  private async save(
    id: string,
    name: string,
    lines: readonly DishIngredient[],
    store: (dish: Dish) => Promise<void>,
  ): Promise<boolean> {
    let ingredients: readonly Ingredient[] = [];
    const read = await this.attempt(SAVE_FAILED, async () => {
      ingredients = await this.ingredientRepository.list();
    });
    if (!read) return false;

    const unitTypes = new Map(ingredients.map(({ id, unitType }) => [id, unitType]));
    const problem = validateDishLines(lines, (ingredientId) => unitTypes.get(ingredientId));
    if (problem) throw new InvalidDishIngredientsError(problem);

    const dish: Dish = {
      id,
      name,
      ingredients: lines.map(({ ingredientId, quantity, unit }) => ({ ingredientId, quantity, unit })),
    };
    return this.attempt(SAVE_FAILED, () => store(dish));
  }

  private async attempt(failureMessage: string, operation: () => Promise<void>): Promise<boolean> {
    try {
      await operation();
      this.error.set(null);
      return true;
    } catch (cause) {
      const detail = cause instanceof Error ? cause.message : String(cause);
      this.error.set(`${failureMessage}: ${detail}`);
      return false;
    }
  }
}
