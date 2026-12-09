import { EnvironmentProviders, inject, makeEnvironmentProviders } from '@angular/core';
import { DishPlanning } from '../../dishes/domain/dish-planning';
import { IS_TAURI } from '../../shared/persistence/persistence.providers';
import { SqlitePersistence } from '../../shared/persistence/sqlite/sqlite-persistence';
import { CalendarDishPlanning } from '../application/calendar-dish-planning';
import { MealPlanner } from '../application/meal-planner';
import { PlannedMealRepository } from '../domain/planned-meal.repository';
import { BrowserPlannedMealRepository } from './browser/browser-planned-meal.repository';
import { SqlitePlannedMealRepository } from './sqlite/sqlite-planned-meal.repository';

/**
 * Registers the meal planner with the repository for the current runtime, and the
 * `DishPlanning` the dishes page needs to warn about, and unplan, a planned dish being deleted.
 */
export function provideCalendar(): EnvironmentProviders {
  return makeEnvironmentProviders([
    {
      provide: PlannedMealRepository,
      useFactory: () => {
        if (!inject(IS_TAURI)()) return new BrowserPlannedMealRepository();
        const persistence = inject(SqlitePersistence);
        return new SqlitePlannedMealRepository(() => persistence.database());
      },
    },
    { provide: DishPlanning, useClass: CalendarDishPlanning },
    MealPlanner,
  ]);
}
