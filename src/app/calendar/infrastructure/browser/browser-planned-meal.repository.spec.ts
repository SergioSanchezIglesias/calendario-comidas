import { PlannedMeal } from '../../domain/planned-meal';
import {
  BrowserPlannedMealRepository,
  PLANNED_MEALS_STORAGE_KEY,
} from './browser-planned-meal.repository';

const meal = (id: string, date: string, dishId: string, position = 0): PlannedMeal => ({
  id,
  date,
  dishId,
  position,
});

describe('BrowserPlannedMealRepository', () => {
  afterEach(() => localStorage.clear());

  it('stores the meals under the namespaced key', async () => {
    await new BrowserPlannedMealRepository().add(meal('a', '2026-12-09', 'paella'));

    expect(PLANNED_MEALS_STORAGE_KEY).toBe('calendario-comidas:planned-meals');
    expect(JSON.parse(localStorage.getItem(PLANNED_MEALS_STORAGE_KEY)!)).toEqual([
      { id: 'a', date: '2026-12-09', dishId: 'paella', position: 0 },
    ]);
  });

  it('starts empty and keeps the meals for the next instance', async () => {
    expect(
      await new BrowserPlannedMealRepository().listBetween('0000-01-01', '9999-12-31'),
    ).toEqual([]);

    await new BrowserPlannedMealRepository().add(meal('a', '2026-12-09', 'paella'));

    expect(
      await new BrowserPlannedMealRepository().listBetween('2026-12-01', '2026-12-31'),
    ).toEqual([meal('a', '2026-12-09', 'paella')]);
  });

  it('lists the meals between two dates, inclusive, in day and position order', async () => {
    const repository = new BrowserPlannedMealRepository();
    await repository.add(meal('next', '2027-01-01', 'paella'));
    await repository.add(meal('last', '2026-12-31', 'paella'));
    await repository.add(meal('second', '2026-12-01', 'flan', 1));
    await repository.add(meal('first', '2026-12-01', 'paella', 0));
    await repository.add(meal('before', '2026-11-30', 'paella'));

    const meals = await repository.listBetween('2026-12-01', '2026-12-31');

    expect(meals.map(({ id }) => id)).toEqual(['first', 'second', 'last']);
  });

  it('rejects a dish that is already planned that day, like the UNIQUE constraint', async () => {
    const repository = new BrowserPlannedMealRepository();
    await repository.add(meal('a', '2026-12-09', 'paella'));

    await expect(repository.add(meal('b', '2026-12-09', 'paella', 1))).rejects.toThrow();
    expect(await repository.countByDish('paella')).toBe(1);
  });

  it('moves a meal to another day and position', async () => {
    const repository = new BrowserPlannedMealRepository();
    await repository.add(meal('a', '2026-12-09', 'paella'));

    await repository.move('a', '2026-12-10', 4);

    expect(await repository.listBetween('2026-12-01', '2026-12-31')).toEqual([
      meal('a', '2026-12-10', 'paella', 4),
    ]);
  });

  it('removes one meal, or every meal of a dish', async () => {
    const repository = new BrowserPlannedMealRepository();
    await repository.add(meal('a', '2026-12-09', 'paella'));
    await repository.add(meal('b', '2026-12-10', 'paella'));
    await repository.add(meal('c', '2026-12-10', 'flan', 1));
    await repository.add(meal('d', '2027-03-01', 'paella'));

    await repository.remove('a');
    expect(await repository.countByDish('paella')).toBe(2);

    await repository.removeByDish('paella');
    expect(await repository.countByDish('paella')).toBe(0);
    expect(await repository.listBetween('0000-01-01', '9999-12-31')).toEqual([
      meal('c', '2026-12-10', 'flan', 1),
    ]);
  });

  it('counts the days of a dish in every month', async () => {
    const repository = new BrowserPlannedMealRepository();
    await repository.add(meal('a', '2026-12-09', 'paella'));
    await repository.add(meal('b', '2027-05-10', 'paella'));
    await repository.add(meal('c', '2026-12-09', 'flan', 1));

    expect(await repository.countByDish('paella')).toBe(2);
    expect(await repository.countByDish('flan')).toBe(1);
    expect(await repository.countByDish('unknown')).toBe(0);
  });
});
