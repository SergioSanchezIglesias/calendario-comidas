import { PlannedMeal, byPosition, hasDish, nextPosition } from './planned-meal';

const meal = (dishId: string, position: number): PlannedMeal => ({
  id: `${dishId}-${position}`,
  date: '2026-12-09',
  dishId,
  position,
});

describe('planned meals of a day', () => {
  it('are ordered by position', () => {
    const meals = [meal('flan', 4), meal('paella', 0), meal('sopa', 2)];

    expect([...meals].sort(byPosition).map(({ dishId }) => dishId)).toEqual([
      'paella',
      'sopa',
      'flan',
    ]);
  });

  it('hold a dish at most once', () => {
    const meals = [meal('paella', 0)];

    expect(hasDish(meals, 'paella')).toBe(true);
    expect(hasDish(meals, 'flan')).toBe(false);
    expect(hasDish([], 'paella')).toBe(false);
  });

  it('get the next position after the highest one', () => {
    expect(nextPosition([])).toBe(0);
    expect(nextPosition([meal('paella', 0)])).toBe(1);
    expect(nextPosition([meal('paella', 5), meal('flan', 2)])).toBe(6);
  });
});
