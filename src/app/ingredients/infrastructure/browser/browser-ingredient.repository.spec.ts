import { STORAGE_NAMESPACE } from '../../../shared/persistence/browser/browser-persistence';
import { Ingredient } from '../../domain/ingredient';
import {
  BrowserIngredientRepository,
  INGREDIENTS_STORAGE_KEY,
} from './browser-ingredient.repository';

const SUGAR: Ingredient = { id: 'sugar', name: 'Azúcar', unitType: 'mass' };
const MILK: Ingredient = { id: 'milk', name: 'Leche', unitType: 'volume' };

describe('BrowserIngredientRepository', () => {
  afterEach(() => localStorage.clear());

  it('starts empty', async () => {
    expect(await new BrowserIngredientRepository(localStorage).list()).toEqual([]);
  });

  it('round-trips ingredients through create, update and delete', async () => {
    const repository = new BrowserIngredientRepository(localStorage);

    await repository.create(SUGAR);
    await repository.create(MILK);
    expect(await repository.list()).toEqual([SUGAR, MILK]);

    await repository.update({ id: 'milk', name: 'Leche entera', unitType: 'unit' });
    expect(await repository.list()).toEqual([
      SUGAR,
      { id: 'milk', name: 'Leche entera', unitType: 'unit' },
    ]);

    await repository.delete('sugar');
    expect(await repository.list()).toEqual([{ id: 'milk', name: 'Leche entera', unitType: 'unit' }]);
  });

  it('keeps the data for a new instance, as a JSON array under the app namespace', async () => {
    await new BrowserIngredientRepository(localStorage).create(SUGAR);

    expect(INGREDIENTS_STORAGE_KEY).toBe('calendario-comidas:ingredients');
    expect(INGREDIENTS_STORAGE_KEY.startsWith(STORAGE_NAMESPACE)).toBe(true);
    expect(JSON.parse(localStorage.getItem(INGREDIENTS_STORAGE_KEY) ?? '')).toEqual([SUGAR]);
    expect(await new BrowserIngredientRepository(localStorage).list()).toEqual([SUGAR]);
  });

  it('ignores other keys and leaves them untouched', async () => {
    localStorage.setItem('calendario-comidas:dishes', '[{"id":"paella"}]');
    localStorage.setItem('ingredients', '[{"id":"foreign"}]');
    const repository = new BrowserIngredientRepository(localStorage);

    expect(await repository.list()).toEqual([]);
    await repository.create(SUGAR);
    await repository.delete('sugar');

    expect(localStorage.getItem('calendario-comidas:dishes')).toBe('[{"id":"paella"}]');
    expect(localStorage.getItem('ingredients')).toBe('[{"id":"foreign"}]');
  });
});
