import { TestBed } from '@angular/core/testing';
import { DishCatalog } from '../../dishes/application/dish-catalog';
import { DishPlanning } from '../../dishes/domain/dish-planning';
import { provideDishes } from '../../dishes/infrastructure/dishes.providers';
import { IngredientCatalog } from '../../ingredients/application/ingredient-catalog';
import { provideIngredients } from '../../ingredients/infrastructure/ingredients.providers';
import { IS_TAURI, providePersistence } from '../../shared/persistence/persistence.providers';
import { CalendarDishPlanning } from '../application/calendar-dish-planning';
import { MealPlanner } from '../application/meal-planner';
import { TODAY } from '../application/today';
import { PlannedMealRepository } from '../domain/planned-meal.repository';
import { BrowserPlannedMealRepository } from './browser/browser-planned-meal.repository';
import { provideCalendar } from './calendar.providers';
import { SqlitePlannedMealRepository } from './sqlite/sqlite-planned-meal.repository';

function configure(isTauri: boolean): void {
  TestBed.configureTestingModule({
    providers: [
      providePersistence(),
      provideIngredients(),
      provideDishes(),
      provideCalendar(),
      { provide: IS_TAURI, useValue: () => isTauri },
      { provide: TODAY, useValue: () => '2026-12-09' },
    ],
  });
}

describe('provideCalendar', () => {
  afterEach(() => localStorage.clear());

  it('uses the browser repository outside Tauri', () => {
    configure(false);

    expect(TestBed.inject(PlannedMealRepository)).toBeInstanceOf(BrowserPlannedMealRepository);
  });

  it('uses the SQLite repository inside Tauri, on the shared database handle', async () => {
    configure(true);

    expect(TestBed.inject(PlannedMealRepository)).toBeInstanceOf(SqlitePlannedMealRepository);
    // Outside the Tauri runtime `init()` fails, so the handle never exists.
    await expect(
      TestBed.inject(PlannedMealRepository).listBetween('2026-12-01', '2026-12-31'),
    ).rejects.toThrow('The SQLite database is not open');
  });

  it('gives the dishes feature the planning port backed by the stored calendar', () => {
    configure(false);

    expect(TestBed.inject(DishPlanning)).toBeInstanceOf(CalendarDishPlanning);
  });

  it('counts and unplans, through the port, the dishes planned with the planner', async () => {
    configure(false);
    const ingredients = TestBed.inject(IngredientCatalog);
    const dishes = TestBed.inject(DishCatalog);
    const planner = TestBed.inject(MealPlanner);
    const planning = TestBed.inject(DishPlanning);
    await ingredients.create('Arroz', 'mass');
    const rice = ingredients.ingredients()[0];
    await dishes.create('Paella', [{ ingredientId: rice.id, quantity: 200, unit: 'g' }]);
    const paella = dishes.dishes()[0];
    await planner.load(2026, 12);
    await planner.plan(paella.id, '2026-12-09');
    await planner.plan(paella.id, '2026-12-24');

    expect(await planning.plannedDaysCount(paella.id)).toBe(2);

    await planning.unplan(paella.id);
    await planner.load(2026, 12);

    expect(await planning.plannedDaysCount(paella.id)).toBe(0);
    expect(planner.mealsByDate().size).toBe(0);
  });
});
