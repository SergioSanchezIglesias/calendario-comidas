import { Injectable, computed, inject, signal } from '@angular/core';
import { Ingredient, UnitType } from '../domain/ingredient';
import {
  BlockedIngredientChange,
  DuplicateIngredientNameError,
  IngredientInUseError,
  InvalidIngredientNameError,
} from '../domain/ingredient-errors';
import {
  isSameIngredientName,
  normalizeIngredientName,
  validateIngredientName,
} from '../domain/ingredient-name';
import { IngredientUsage } from '../domain/ingredient-usage';
import { IngredientRepository } from '../domain/ingredient.repository';

/**
 * The shared ingredient catalog.
 *
 * `create` and `update` reject with a domain error (`InvalidIngredientNameError`,
 * `DuplicateIngredientNameError`) when the name breaks a rule. `remove`, and `update` when it changes
 * the unit type, reject with `IngredientInUseError` while a dish uses the ingredient. Repository
 * failures never reject: they are exposed through `error` and the operation resolves to `false`.
 */
@Injectable()
export class IngredientCatalog {
  private readonly repository = inject(IngredientRepository);
  private readonly usage = inject(IngredientUsage);
  private readonly stored = signal<readonly Ingredient[]>([]);

  /** Ingredients sorted alphabetically, ignoring case and accents. */
  readonly ingredients = computed(() =>
    [...this.stored()].sort((a, b) => a.name.localeCompare(b.name, 'es', { sensitivity: 'base' })),
  );

  /** Message of the last repository failure, or `null` after a successful operation. */
  readonly error = signal<string | null>(null);

  async load(): Promise<void> {
    await this.attempt('No se pudieron cargar los ingredientes', async () => {
      this.stored.set(await this.repository.list());
    });
  }

  async create(name: string, unitType: UnitType): Promise<boolean> {
    const ingredient: Ingredient = {
      id: crypto.randomUUID(),
      name: this.acceptedName(name),
      unitType,
    };
    return this.attempt('No se pudo guardar el ingrediente', async () => {
      await this.repository.create(ingredient);
      this.stored.update((items) => [...items, ingredient]);
    });
  }

  async update(id: string, name: string, unitType: UnitType): Promise<boolean> {
    const ingredient: Ingredient = { id, name: this.acceptedName(name, id), unitType };
    const current = this.stored().find((item) => item.id === id);
    if (current && current.unitType !== unitType) {
      const free = await this.ensureUnused(current, 'unit-type-change', 'No se pudo guardar el ingrediente');
      if (!free) return false;
    }
    return this.attempt('No se pudo guardar el ingrediente', async () => {
      await this.repository.update(ingredient);
      this.stored.update((items) => items.map((item) => (item.id === id ? ingredient : item)));
    });
  }

  async remove(id: string): Promise<boolean> {
    const current = this.stored().find((item) => item.id === id);
    if (current) {
      const free = await this.ensureUnused(current, 'delete', 'No se pudo eliminar el ingrediente');
      if (!free) return false;
    }
    return this.attempt('No se pudo eliminar el ingrediente', async () => {
      await this.repository.delete(id);
      this.stored.update((items) => items.filter((item) => item.id !== id));
    });
  }

  /**
   * Throws `IngredientInUseError` when a dish uses the ingredient. Resolves to `false`, with `error`
   * set, when the usage could not be read.
   */
  private async ensureUnused(
    ingredient: Ingredient,
    attempted: BlockedIngredientChange,
    failureMessage: string,
  ): Promise<boolean> {
    let dishNames: string[] = [];
    const checked = await this.attempt(failureMessage, async () => {
      dishNames = await this.usage.dishesUsing(ingredient.id);
    });
    if (checked && dishNames.length > 0) {
      throw new IngredientInUseError(attempted, ingredient.name, dishNames);
    }
    return checked;
  }

  /** Returns the name to store, or throws the domain error for the rule it breaks. */
  private acceptedName(rawName: string, ownId?: string): string {
    const problem = validateIngredientName(rawName);
    if (problem) throw new InvalidIngredientNameError(problem);

    const name = normalizeIngredientName(rawName);
    const taken = this.stored().some(
      (item) => item.id !== ownId && isSameIngredientName(item.name, name),
    );
    if (taken) throw new DuplicateIngredientNameError(name);
    return name;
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
