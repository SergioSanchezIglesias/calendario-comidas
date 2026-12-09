import { TestBed } from '@angular/core/testing';
import { IngredientUsage } from '../../ingredients/domain/ingredient-usage';
import { Dish } from '../domain/dish';
import { DishRepository } from '../domain/dish.repository';
import { InMemoryDishRepository } from '../testing/in-memory-dish.repository';
import { DishIngredientUsage } from './dish-ingredient-usage';

const dish = (name: string, ...ingredientIds: string[]): Dish => ({
  id: name,
  name,
  ingredients: ingredientIds.map((ingredientId) => ({ ingredientId, quantity: 1, unit: 'g' })),
});

function usageWith(repository: DishRepository): IngredientUsage {
  TestBed.configureTestingModule({
    providers: [
      { provide: DishRepository, useValue: repository },
      { provide: IngredientUsage, useClass: DishIngredientUsage },
    ],
  });
  return TestBed.inject(IngredientUsage);
}

describe('DishIngredientUsage', () => {
  it('names the dishes that use the ingredient, sorted like the dish list', async () => {
    const usage = usageWith(
      new InMemoryDishRepository([
        dish('Tarta', 'sugar', 'flour'),
        dish('Paella', 'rice'),
        dish('ñoquis', 'flour', 'sugar'),
        dish('Ácido dulce', 'sugar'),
        dish('natillas', 'milk', 'sugar'),
      ]),
    );

    expect(await usage.dishesUsing('sugar')).toEqual(['Ácido dulce', 'natillas', 'ñoquis', 'Tarta']);
    expect(await usage.dishesUsing('rice')).toEqual(['Paella']);
  });

  it('answers with no dishes for an unused ingredient', async () => {
    const usage = usageWith(new InMemoryDishRepository([dish('Paella', 'rice')]));

    expect(await usage.dishesUsing('sugar')).toEqual([]);
  });

  it('reads the stored dishes on every call', async () => {
    const repository = new InMemoryDishRepository();
    const usage = usageWith(repository);

    expect(await usage.dishesUsing('rice')).toEqual([]);
    await repository.create(dish('Paella', 'rice'));

    expect(await usage.dishesUsing('rice')).toEqual(['Paella']);
  });

  it('rejects when the dishes cannot be read', async () => {
    const repository = new InMemoryDishRepository();
    repository.failure = new Error('disk full');

    await expect(usageWith(repository).dishesUsing('rice')).rejects.toThrow('disk full');
  });
});
