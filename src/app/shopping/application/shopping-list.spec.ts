import { TestBed } from '@angular/core/testing';
import { PlannedMeal } from '../../calendar/domain/planned-meal';
import { PlannedMealRepository } from '../../calendar/domain/planned-meal.repository';
import { InMemoryPlannedMealRepository } from '../../calendar/testing/in-memory-planned-meal.repository';
import { Dish } from '../../dishes/domain/dish';
import { DishRepository } from '../../dishes/domain/dish.repository';
import { InMemoryDishRepository } from '../../dishes/testing/in-memory-dish.repository';
import { Ingredient } from '../../ingredients/domain/ingredient';
import { IngredientRepository } from '../../ingredients/domain/ingredient.repository';
import { InMemoryIngredientRepository } from '../../ingredients/testing/in-memory-ingredient.repository';
import { ShoppingList } from './shopping-list';

const INGREDIENTS: Ingredient[] = [
  { id: 'rice', name: 'Arroz', unitType: 'mass' },
  { id: 'egg', name: 'Huevo', unitType: 'unit' },
  { id: 'milk', name: 'Leche', unitType: 'volume' },
];
const PAELLA: Dish = {
  id: 'paella',
  name: 'Paella',
  ingredients: [{ ingredientId: 'rice', quantity: 1, unit: 'kg' }],
};
const ARROZ: Dish = {
  id: 'arroz',
  name: 'Arroz con huevo',
  ingredients: [
    { ingredientId: 'rice', quantity: 200, unit: 'g' },
    { ingredientId: 'egg', quantity: 2, unit: 'ud' },
  ],
};
const FLAN: Dish = {
  id: 'flan',
  name: 'Flan',
  ingredients: [{ ingredientId: 'milk', quantity: 500, unit: 'ml' }],
};
const meal = (id: string, date: string, dishId: string): PlannedMeal => ({
  id,
  date,
  dishId,
  position: 0,
});

const WEEK = { from: '2026-12-07', to: '2026-12-13' };
const NEXT_WEEK = { from: '2026-12-14', to: '2026-12-20' };

function setup(
  meals: PlannedMeal[] = [
    meal('m1', '2026-12-07', 'paella'),
    meal('m2', '2026-12-08', 'arroz'),
    meal('m3', '2026-12-15', 'flan'),
  ],
) {
  const mealRepository = new InMemoryPlannedMealRepository(meals);
  const dishRepository = new InMemoryDishRepository([PAELLA, ARROZ, FLAN]);
  TestBed.configureTestingModule({
    providers: [
      { provide: PlannedMealRepository, useValue: mealRepository },
      { provide: DishRepository, useValue: dishRepository },
      { provide: IngredientRepository, useValue: new InMemoryIngredientRepository(INGREDIENTS) },
    ],
  });
  return { list: TestBed.inject(ShoppingList), mealRepository, dishRepository };
}

const item = (list: ShoppingList, name: string) =>
  list.items().find((candidate) => candidate.name === name)!;

describe('ShoppingList', () => {
  it('shows the lines of the range with every line checked and the computed total to buy', async () => {
    const { list, mealRepository } = setup();
    expect(list.loaded()).toBe(false);

    await list.show(WEEK);

    expect(mealRepository.ranges).toEqual([['2026-12-07', '2026-12-13']]);
    expect(list.loaded()).toBe(true);
    expect(list.items().map((line) => line.name)).toEqual(['Arroz', 'Huevo']);
    expect(item(list, 'Arroz')).toEqual({
      ingredientId: 'rice',
      name: 'Arroz',
      sources: [
        { dishName: 'Arroz con huevo', count: 1 },
        { dishName: 'Paella', count: 1 },
      ],
      total: { quantity: 1.2, unit: 'kg' },
      checked: true,
      text: '1,2',
      unit: 'kg',
      units: ['g', 'kg'],
      edited: false,
      problem: null,
      buy: { quantity: 1.2, unit: 'kg' },
    });
    expect(item(list, 'Huevo').units).toEqual(['ud']);
    expect(list.checkedCount()).toBe(2);
    expect(list.canCopy()).toBe(true);
  });

  it('unchecks and checks a line, keeping its values', async () => {
    const { list } = setup();
    await list.show(WEEK);
    list.setQuantity('rice', '300');
    list.setUnit('rice', 'g');

    list.setChecked('rice', false);
    expect(item(list, 'Arroz')).toMatchObject({ checked: false, text: '300', unit: 'g' });
    expect(list.checkedCount()).toBe(1);

    list.setChecked('rice', true);
    expect(item(list, 'Arroz')).toMatchObject({ checked: true, text: '300', unit: 'g' });
    expect(list.checkedCount()).toBe(2);
  });

  it('checks and unchecks every line at once', async () => {
    const { list } = setup();
    await list.show(WEEK);

    list.setAllChecked(false);
    expect(list.items().map((line) => line.checked)).toEqual([false, false]);
    expect(list.canCopy()).toBe(false);

    list.setAllChecked(true);
    expect(list.items().map((line) => line.checked)).toEqual([true, true]);
    expect(list.canCopy()).toBe(true);
  });

  it('buys the edited quantity and unit, and restores the total on reset', async () => {
    const { list } = setup();
    await list.show(WEEK);

    list.setQuantity('rice', '0,5');
    expect(item(list, 'Arroz')).toMatchObject({
      edited: true,
      problem: null,
      total: { quantity: 1.2, unit: 'kg' },
      buy: { quantity: 0.5, unit: 'kg' },
    });

    list.setUnit('rice', 'g');
    expect(item(list, 'Arroz')).toMatchObject({ edited: true, buy: { quantity: 0.5, unit: 'g' } });

    list.reset('rice');
    expect(item(list, 'Arroz')).toMatchObject({
      edited: false,
      text: '1,2',
      unit: 'kg',
      buy: { quantity: 1.2, unit: 'kg' },
    });
  });

  it('is not edited when the typed quantity is the computed total again', async () => {
    const { list } = setup();
    await list.show(WEEK);
    list.setQuantity('rice', '2');
    list.setQuantity('rice', '1,2');
    expect(item(list, 'Arroz').edited).toBe(false);
  });

  it('applies the quantity rules of the dishes to an edited quantity', async () => {
    const { list } = setup();
    await list.show(WEEK);

    list.setQuantity('rice', '  ');
    expect(item(list, 'Arroz')).toMatchObject({ edited: true, problem: 'required', buy: null });
    expect(list.canCopy()).toBe(false);

    for (const text of ['0', 'abc', '1,2345', '-1']) {
      list.setQuantity('rice', text);
      expect(item(list, 'Arroz')).toMatchObject({ problem: 'invalid', buy: null });
      expect(list.canCopy()).toBe(false);
    }

    list.setQuantity('rice', '1.5');
    expect(item(list, 'Arroz')).toMatchObject({
      problem: null,
      buy: { quantity: 1.5, unit: 'kg' },
    });
    expect(list.canCopy()).toBe(true);
  });

  it('keeps marks and edits when the same range is shown again', async () => {
    const { list } = setup();
    await list.show(WEEK);
    list.setChecked('egg', false);
    list.setQuantity('rice', '2');

    await list.show({ ...WEEK });

    expect(item(list, 'Huevo').checked).toBe(false);
    expect(item(list, 'Arroz')).toMatchObject({ edited: true, text: '2' });
  });

  it('starts fresh for another range and keeps each range apart', async () => {
    const { list } = setup([
      meal('m1', '2026-12-07', 'paella'),
      meal('m2', '2026-12-15', 'paella'),
    ]);
    await list.show(WEEK);
    list.setChecked('rice', false);
    list.setQuantity('rice', '2');

    await list.show(NEXT_WEEK);
    expect(item(list, 'Arroz')).toMatchObject({ checked: true, edited: false, text: '1' });

    await list.show(WEEK);
    expect(item(list, 'Arroz')).toMatchObject({ checked: false, edited: true, text: '2' });
  });

  it('starts fresh in a new instance, as after reloading the app', async () => {
    const first = setup();
    await first.list.show(WEEK);
    first.list.setChecked('rice', false);

    TestBed.resetTestingModule();
    const second = setup();
    await second.list.show(WEEK);
    expect(item(second.list, 'Arroz').checked).toBe(true);
  });

  it('computes the total again when the plan changed, keeping the marks', async () => {
    const { list, mealRepository } = setup();
    await list.show(WEEK);
    list.setChecked('rice', false);

    await mealRepository.add(meal('m9', '2026-12-09', 'paella'));
    await list.show(WEEK);

    expect(item(list, 'Arroz')).toMatchObject({
      checked: false,
      total: { quantity: 2.2, unit: 'kg' },
      text: '2,2',
    });
  });

  it('hides the lines of the previous range while another range loads', async () => {
    const { list, mealRepository } = setup();
    await list.show(WEEK);

    mealRepository.delayNextList();
    const pending = list.show(NEXT_WEEK);
    expect(list.loaded()).toBe(false);
    expect(list.items()).toEqual([]);

    mealRepository.releaseDelayed();
    await pending;
    expect(list.items().map((line) => line.name)).toEqual(['Leche']);
  });

  it('ignores a slower read of a range that is no longer shown', async () => {
    const { list, mealRepository } = setup();
    mealRepository.delayNextList();
    const slow = list.show(WEEK);
    await list.show(NEXT_WEEK);

    mealRepository.releaseDelayed();
    await slow;

    expect(list.range()).toEqual(NEXT_WEEK);
    expect(list.items().map((line) => line.name)).toEqual(['Leche']);
  });

  it('exposes a repository failure as an error and clears it on the next read', async () => {
    const { list, dishRepository } = setup();
    dishRepository.failure = new Error('disk full');

    await list.show(WEEK);
    expect(list.error()).toBe('No se pudo cargar la lista de la compra: disk full');
    expect(list.loaded()).toBe(false);

    dishRepository.failure = null;
    await list.show(WEEK);
    expect(list.error()).toBeNull();
    expect(list.loaded()).toBe(true);
  });
});
