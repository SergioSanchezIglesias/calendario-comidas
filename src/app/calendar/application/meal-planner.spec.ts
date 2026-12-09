import { TestBed } from '@angular/core/testing';
import { PlannedMeal } from '../domain/planned-meal';
import { PlannedMealRepository } from '../domain/planned-meal.repository';
import { InMemoryPlannedMealRepository } from '../testing/in-memory-planned-meal.repository';
import { MealPlanner } from './meal-planner';
import { TODAY } from './today';

const meal = (id: string, date: string, dishId: string, position = 0): PlannedMeal => ({
  id,
  date,
  dishId,
  position,
});

function plannerWith(
  repository: PlannedMealRepository,
  today: () => string = () => '2026-12-09',
): MealPlanner {
  TestBed.configureTestingModule({
    providers: [
      MealPlanner,
      { provide: PlannedMealRepository, useValue: repository },
      { provide: TODAY, useValue: today },
    ],
  });
  return TestBed.inject(MealPlanner);
}

/** "dishId@position" of the meals of a day, in the order the planner exposes them. */
const day = (planner: MealPlanner, date: string): string[] =>
  (planner.mealsByDate().get(date) ?? []).map(({ dishId, position }) => `${dishId}@${position}`);

describe('MealPlanner', () => {
  describe('month', () => {
    it('starts on the month of today', () => {
      const planner = plannerWith(new InMemoryPlannedMealRepository());

      expect([planner.year(), planner.month()]).toEqual([2026, 12]);
      expect(planner.today()).toBe('2026-12-09');
      expect(planner.label()).toBe('Diciembre 2026');
      expect(planner.weeks()[0]).toEqual([
        null,
        '2026-12-01',
        '2026-12-02',
        '2026-12-03',
        '2026-12-04',
        '2026-12-05',
        '2026-12-06',
      ]);
    });

    it('loads the meals of the requested month only, grouped by day in position order', async () => {
      const repository = new InMemoryPlannedMealRepository([
        meal('n', '2026-11-30', 'paella'),
        meal('b', '2026-12-01', 'flan', 1),
        meal('a', '2026-12-01', 'paella', 0),
        meal('c', '2026-12-31', 'paella'),
        meal('j', '2027-01-01', 'paella'),
      ]);
      const planner = plannerWith(repository);

      await expect(planner.load(2026, 12)).resolves.toBe(true);

      expect([...planner.mealsByDate().keys()].sort()).toEqual(['2026-12-01', '2026-12-31']);
      expect(day(planner, '2026-12-01')).toEqual(['paella@0', 'flan@1']);
      expect(repository.ranges).toEqual([['2026-12-01', '2026-12-31']]);
    });

    it('asks for 28 or 29 days of February', async () => {
      const repository = new InMemoryPlannedMealRepository();
      const planner = plannerWith(repository);

      await planner.load(2027, 2);
      await planner.load(2028, 2);

      expect(repository.ranges).toEqual([
        ['2027-02-01', '2027-02-28'],
        ['2028-02-01', '2028-02-29'],
      ]);
    });

    it('goes to the previous and next month, across the year boundary', async () => {
      const repository = new InMemoryPlannedMealRepository([
        meal('a', '2026-11-15', 'paella'),
        meal('b', '2027-01-02', 'flan'),
      ]);
      const planner = plannerWith(repository);
      await planner.load(2026, 12);

      await planner.previousMonth();
      expect(planner.label()).toBe('Noviembre 2026');
      expect(day(planner, '2026-11-15')).toEqual(['paella@0']);

      await planner.nextMonth();
      await planner.nextMonth();
      expect([planner.year(), planner.month()]).toEqual([2027, 1]);
      expect(planner.label()).toBe('Enero 2027');
      expect(day(planner, '2027-01-02')).toEqual(['flan@0']);
      expect(planner.weeks().flat().filter(Boolean)).toHaveLength(31);
    });

    it('goes back to the month of today, reading the clock again', async () => {
      let today = '2026-12-09';
      const planner = plannerWith(new InMemoryPlannedMealRepository(), () => today);
      await planner.load(2027, 6);

      today = '2027-01-01';
      await planner.goToToday();

      expect([planner.year(), planner.month()]).toEqual([2027, 1]);
      expect(planner.today()).toBe('2027-01-01');
    });

    it('keeps the last requested month when an earlier load finishes later', async () => {
      const repository = new InMemoryPlannedMealRepository([
        meal('a', '2026-12-01', 'paella'),
        meal('b', '2027-01-01', 'flan'),
      ]);
      const planner = plannerWith(repository);
      repository.delayNextList();

      const slow = planner.load(2026, 12);
      await planner.load(2027, 1);
      repository.releaseDelayed();
      await slow;

      expect(planner.label()).toBe('Enero 2027');
      expect([...planner.mealsByDate().keys()]).toEqual(['2027-01-01']);
    });
  });

  describe('plan', () => {
    it('appends the dish to the day with the next position', async () => {
      const repository = new InMemoryPlannedMealRepository();
      const planner = plannerWith(repository);
      await planner.load(2026, 12);

      await expect(planner.plan('paella', '2026-12-09')).resolves.toBe(true);
      await expect(planner.plan('flan', '2026-12-09')).resolves.toBe(true);
      await expect(planner.plan('paella', '2026-12-10')).resolves.toBe(true);

      expect(day(planner, '2026-12-09')).toEqual(['paella@0', 'flan@1']);
      expect(day(planner, '2026-12-10')).toEqual(['paella@0']);
      expect(
        repository.stored().map(({ date, dishId, position }) => [date, dishId, position]),
      ).toEqual([
        ['2026-12-09', 'paella', 0],
        ['2026-12-09', 'flan', 1],
        ['2026-12-10', 'paella', 0],
      ]);
      expect(new Set(repository.stored().map(({ id }) => id)).size).toBe(3);
    });

    it('continues after the highest position of the day, even with gaps', async () => {
      const repository = new InMemoryPlannedMealRepository([
        meal('a', '2026-12-09', 'paella', 2),
        meal('b', '2026-12-09', 'flan', 5),
      ]);
      const planner = plannerWith(repository);
      await planner.load(2026, 12);

      await planner.plan('sopa', '2026-12-09');

      expect(day(planner, '2026-12-09')).toEqual(['paella@2', 'flan@5', 'sopa@6']);
    });

    it('does nothing when the dish is already on that day', async () => {
      const repository = new InMemoryPlannedMealRepository();
      const planner = plannerWith(repository);
      await planner.load(2026, 12);
      await planner.plan('paella', '2026-12-09');

      await expect(planner.plan('paella', '2026-12-09')).resolves.toBe(true);

      expect(day(planner, '2026-12-09')).toEqual(['paella@0']);
      expect(repository.stored()).toHaveLength(1);
      expect(repository.writes).toBe(1);
    });
  });

  describe('move', () => {
    it('moves the meal to the end of the target day', async () => {
      const repository = new InMemoryPlannedMealRepository([
        meal('a', '2026-12-09', 'paella', 0),
        meal('b', '2026-12-09', 'flan', 1),
        meal('c', '2026-12-10', 'sopa', 0),
      ]);
      const planner = plannerWith(repository);
      await planner.load(2026, 12);

      await expect(planner.move('a', '2026-12-10')).resolves.toBe(true);

      expect(day(planner, '2026-12-09')).toEqual(['flan@1']);
      expect(day(planner, '2026-12-10')).toEqual(['sopa@0', 'paella@1']);
      expect(repository.stored().find(({ id }) => id === 'a')).toEqual(
        meal('a', '2026-12-10', 'paella', 1),
      );
    });

    it('moves to an empty day at position 0 and leaves no entry for the emptied day', async () => {
      const repository = new InMemoryPlannedMealRepository([meal('a', '2026-12-09', 'paella', 3)]);
      const planner = plannerWith(repository);
      await planner.load(2026, 12);

      await planner.move('a', '2026-12-25');

      expect(planner.mealsByDate().has('2026-12-09')).toBe(false);
      expect(day(planner, '2026-12-25')).toEqual(['paella@0']);
    });

    it('does nothing when the target day already has the dish', async () => {
      const repository = new InMemoryPlannedMealRepository([
        meal('a', '2026-12-09', 'paella', 0),
        meal('b', '2026-12-10', 'paella', 0),
      ]);
      const planner = plannerWith(repository);
      await planner.load(2026, 12);

      await expect(planner.move('a', '2026-12-10')).resolves.toBe(true);

      expect(day(planner, '2026-12-09')).toEqual(['paella@0']);
      expect(day(planner, '2026-12-10')).toEqual(['paella@0']);
      expect(repository.writes).toBe(0);
    });

    it('does nothing when dropped on its own day or when the meal is unknown', async () => {
      const repository = new InMemoryPlannedMealRepository([
        meal('a', '2026-12-09', 'paella', 0),
        meal('b', '2026-12-09', 'flan', 1),
      ]);
      const planner = plannerWith(repository);
      await planner.load(2026, 12);

      await expect(planner.move('a', '2026-12-09')).resolves.toBe(true);
      await expect(planner.move('missing', '2026-12-10')).resolves.toBe(true);

      expect(day(planner, '2026-12-09')).toEqual(['paella@0', 'flan@1']);
      expect(repository.writes).toBe(0);
    });
  });

  describe('unplan', () => {
    it('removes the meal from its day', async () => {
      const repository = new InMemoryPlannedMealRepository([
        meal('a', '2026-12-09', 'paella', 0),
        meal('b', '2026-12-09', 'flan', 1),
      ]);
      const planner = plannerWith(repository);
      await planner.load(2026, 12);

      await expect(planner.unplan('a')).resolves.toBe(true);

      expect(day(planner, '2026-12-09')).toEqual(['flan@1']);
      expect(repository.stored()).toEqual([meal('b', '2026-12-09', 'flan', 1)]);
    });
  });

  describe('repository failures', () => {
    it('surfaces a failed load and keeps the requested month', async () => {
      const repository = new InMemoryPlannedMealRepository();
      repository.failure = new Error('disk full');
      const planner = plannerWith(repository);

      await expect(planner.load(2027, 3)).resolves.toBe(false);

      expect(planner.error()).toBe('No se pudo cargar el calendario: disk full');
      expect(planner.label()).toBe('Marzo 2027');
      expect(planner.mealsByDate().size).toBe(0);
    });

    it('surfaces a failed plan, move and unplan without changing the calendar', async () => {
      const repository = new InMemoryPlannedMealRepository([meal('a', '2026-12-09', 'paella', 0)]);
      const planner = plannerWith(repository);
      await planner.load(2026, 12);
      repository.failure = new Error('disk full');

      await expect(planner.plan('flan', '2026-12-09')).resolves.toBe(false);
      expect(planner.error()).toBe('No se pudo planificar el plato: disk full');

      await expect(planner.move('a', '2026-12-10')).resolves.toBe(false);
      expect(planner.error()).toBe('No se pudo mover el plato: disk full');

      await expect(planner.unplan('a')).resolves.toBe(false);
      expect(planner.error()).toBe('No se pudo quitar el plato: disk full');

      expect(day(planner, '2026-12-09')).toEqual(['paella@0']);
      expect(planner.mealsByDate().size).toBe(1);
    });

    it('clears the error after the next successful operation', async () => {
      const repository = new InMemoryPlannedMealRepository();
      const planner = plannerWith(repository);
      repository.failure = new Error('disk full');
      await planner.load(2026, 12);

      repository.failure = null;
      await planner.plan('paella', '2026-12-09');

      expect(planner.error()).toBeNull();
    });
  });
});
