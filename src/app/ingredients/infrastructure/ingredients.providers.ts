import { EnvironmentProviders, inject, makeEnvironmentProviders } from '@angular/core';
import { IS_TAURI } from '../../shared/persistence/persistence.providers';
import { SqlitePersistence } from '../../shared/persistence/sqlite/sqlite-persistence';
import { IngredientCatalog } from '../application/ingredient-catalog';
import { IngredientRepository } from '../domain/ingredient.repository';
import { BrowserIngredientRepository } from './browser/browser-ingredient.repository';
import { SqliteIngredientRepository } from './sqlite/sqlite-ingredient.repository';

/**
 * Registers the ingredient catalog with the repository for the current runtime.
 * The catalog also needs an `IngredientUsage`, registered by the feature that uses ingredients
 * (`provideDishes()`).
 */
export function provideIngredients(): EnvironmentProviders {
  return makeEnvironmentProviders([
    {
      provide: IngredientRepository,
      useFactory: () => {
        if (!inject(IS_TAURI)()) return new BrowserIngredientRepository();
        const persistence = inject(SqlitePersistence);
        return new SqliteIngredientRepository(() => persistence.database());
      },
    },
    IngredientCatalog,
  ]);
}
