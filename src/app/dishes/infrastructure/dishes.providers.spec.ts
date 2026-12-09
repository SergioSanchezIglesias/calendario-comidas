import { TestBed } from '@angular/core/testing';
import { IngredientCatalog } from '../../ingredients/application/ingredient-catalog';
import { IngredientInUseError } from '../../ingredients/domain/ingredient-errors';
import { IngredientUsage } from '../../ingredients/domain/ingredient-usage';
import { provideIngredients } from '../../ingredients/infrastructure/ingredients.providers';
import { IS_TAURI, providePersistence } from '../../shared/persistence/persistence.providers';
import { DishCatalog } from '../application/dish-catalog';
import { DishIngredientUsage } from '../application/dish-ingredient-usage';
import { DishRepository } from '../domain/dish.repository';
import { BrowserDishRepository } from './browser/browser-dish.repository';
import { provideDishes } from './dishes.providers';
import { SqliteDishRepository } from './sqlite/sqlite-dish.repository';

function configure(isTauri: boolean): void {
  TestBed.configureTestingModule({
    providers: [
      providePersistence(),
      provideIngredients(),
      provideDishes(),
      { provide: IS_TAURI, useValue: () => isTauri },
    ],
  });
}

describe('provideDishes', () => {
  afterEach(() => localStorage.clear());

  it('uses the browser repository outside Tauri', () => {
    configure(false);

    expect(TestBed.inject(DishRepository)).toBeInstanceOf(BrowserDishRepository);
  });

  it('uses the SQLite repository inside Tauri, on the shared database handle', async () => {
    configure(true);

    expect(TestBed.inject(DishRepository)).toBeInstanceOf(SqliteDishRepository);
    // Outside the Tauri runtime `init()` fails, so the handle never exists.
    await expect(TestBed.inject(DishRepository).list()).rejects.toThrow(
      'The SQLite database is not open',
    );
  });

  it('gives the ingredient catalog the usage port backed by the dish repository', () => {
    configure(false);

    expect(TestBed.inject(IngredientUsage)).toBeInstanceOf(DishIngredientUsage);
  });

  it('protects an ingredient from the moment a dish uses it until the dish is deleted', async () => {
    configure(false);
    const ingredients = TestBed.inject(IngredientCatalog);
    const dishes = TestBed.inject(DishCatalog);
    await ingredients.create('Arroz', 'mass');
    const rice = ingredients.ingredients()[0];
    await dishes.create('Paella', [{ ingredientId: rice.id, quantity: 200, unit: 'g' }]);

    await expect(ingredients.remove(rice.id)).rejects.toBeInstanceOf(IngredientInUseError);
    await expect(ingredients.update(rice.id, 'Arroz', 'unit')).rejects.toBeInstanceOf(
      IngredientInUseError,
    );
    await expect(ingredients.update(rice.id, 'Arroz bomba', 'mass')).resolves.toBe(true);

    await dishes.remove(dishes.dishes()[0].id);

    await expect(ingredients.remove(rice.id)).resolves.toBe(true);
    expect(ingredients.ingredients()).toEqual([]);
  });
});
