import { STORAGE_NAMESPACE } from '../../../shared/persistence/browser/browser-persistence';
import { Dish } from '../../domain/dish';
import { BrowserDishRepository, DISHES_STORAGE_KEY } from './browser-dish.repository';

const PAELLA: Dish = {
  id: 'paella',
  name: 'Paella',
  ingredients: [
    { ingredientId: 'rice', quantity: 0.5, unit: 'kg' },
    { ingredientId: 'tomato', quantity: 2, unit: 'ud' },
  ],
};
const FLAN: Dish = {
  id: 'flan',
  name: 'Flan',
  ingredients: [{ ingredientId: 'milk', quantity: 500, unit: 'ml' }],
};

describe('BrowserDishRepository', () => {
  afterEach(() => localStorage.clear());

  it('starts empty', async () => {
    expect(await new BrowserDishRepository(localStorage).list()).toEqual([]);
  });

  it('round-trips dishes and their lines through create, update and delete', async () => {
    const repository = new BrowserDishRepository(localStorage);

    await repository.create(PAELLA);
    await repository.create(FLAN);
    expect(await repository.list()).toEqual([PAELLA, FLAN]);

    const updated: Dish = {
      id: 'flan',
      name: 'Flan de huevo',
      ingredients: [{ ingredientId: 'egg', quantity: 1.5, unit: 'ud' }],
    };
    await repository.update(updated);
    expect(await repository.list()).toEqual([PAELLA, updated]);

    await repository.delete('paella');
    expect(await repository.list()).toEqual([updated]);
  });

  it('keeps the data for a new instance, as a JSON array under the app namespace', async () => {
    await new BrowserDishRepository(localStorage).create(PAELLA);

    expect(DISHES_STORAGE_KEY).toBe('calendario-comidas:dishes');
    expect(DISHES_STORAGE_KEY.startsWith(STORAGE_NAMESPACE)).toBe(true);
    expect(JSON.parse(localStorage.getItem(DISHES_STORAGE_KEY) ?? '')).toEqual([PAELLA]);
    expect(await new BrowserDishRepository(localStorage).list()).toEqual([PAELLA]);
  });

  it('ignores other keys and leaves them untouched', async () => {
    localStorage.setItem('calendario-comidas:ingredients', '[{"id":"rice"}]');
    localStorage.setItem('dishes', '[{"id":"foreign"}]');
    const repository = new BrowserDishRepository(localStorage);

    expect(await repository.list()).toEqual([]);
    await repository.create(PAELLA);
    await repository.delete('paella');

    expect(localStorage.getItem('calendario-comidas:ingredients')).toBe('[{"id":"rice"}]');
    expect(localStorage.getItem('dishes')).toBe('[{"id":"foreign"}]');
  });
});
