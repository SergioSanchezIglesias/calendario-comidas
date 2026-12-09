import { EnvironmentProviders, inject, makeEnvironmentProviders } from '@angular/core';
import { IngredientUsage } from '../../ingredients/domain/ingredient-usage';
import { IS_TAURI } from '../../shared/persistence/persistence.providers';
import { SqlitePersistence } from '../../shared/persistence/sqlite/sqlite-persistence';
import { DishCatalog } from '../application/dish-catalog';
import { DishIngredientUsage } from '../application/dish-ingredient-usage';
import { DishRepository } from '../domain/dish.repository';
import { BrowserDishRepository } from './browser/browser-dish.repository';
import { SqliteDishRepository } from './sqlite/sqlite-dish.repository';

/**
 * Registers the dish catalog with the repository for the current runtime, and the
 * `IngredientUsage` the ingredient catalog needs to protect the ingredients used by dishes.
 */
export function provideDishes(): EnvironmentProviders {
  return makeEnvironmentProviders([
    {
      provide: DishRepository,
      useFactory: () => {
        if (!inject(IS_TAURI)()) return new BrowserDishRepository();
        const persistence = inject(SqlitePersistence);
        return new SqliteDishRepository(() => persistence.database());
      },
    },
    { provide: IngredientUsage, useClass: DishIngredientUsage },
    DishCatalog,
  ]);
}
