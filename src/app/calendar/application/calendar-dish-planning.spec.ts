import { TestBed } from '@angular/core/testing';
import { DishPlanning } from '../../dishes/domain/dish-planning';
import { PlannedMealRepository } from '../domain/planned-meal.repository';
import { InMemoryPlannedMealRepository } from '../testing/in-memory-planned-meal.repository';
import { CalendarDishPlanning } from './calendar-dish-planning';

function planningWith(repository: PlannedMealRepository): DishPlanning {
  TestBed.configureTestingModule({
    providers: [
      { provide: PlannedMealRepository, useValue: repository },
      { provide: DishPlanning, useClass: CalendarDishPlanning },
    ],
  });
  return TestBed.inject(DishPlanning);
}

const STORED = [
  { id: 'a', date: '2026-12-09', dishId: 'paella', position: 0 },
  { id: 'b', date: '2027-02-01', dishId: 'paella', position: 0 },
  { id: 'c', date: '2026-12-09', dishId: 'flan', position: 1 },
];

describe('CalendarDishPlanning', () => {
  it('counts the days a dish is planned on, in any month', async () => {
    const planning = planningWith(new InMemoryPlannedMealRepository(STORED));

    expect(await planning.plannedDaysCount('paella')).toBe(2);
    expect(await planning.plannedDaysCount('flan')).toBe(1);
    expect(await planning.plannedDaysCount('sopa')).toBe(0);
  });

  it('removes the dish from every day and leaves the other dishes', async () => {
    const repository = new InMemoryPlannedMealRepository(STORED);
    const planning = planningWith(repository);

    await planning.unplan('paella');

    expect(await planning.plannedDaysCount('paella')).toBe(0);
    expect(repository.stored()).toEqual([STORED[2]]);
  });

  it('rejects when the calendar cannot be read or written', async () => {
    const repository = new InMemoryPlannedMealRepository(STORED);
    repository.failure = new Error('disk full');
    const planning = planningWith(repository);

    await expect(planning.plannedDaysCount('paella')).rejects.toThrow('disk full');
    await expect(planning.unplan('paella')).rejects.toThrow('disk full');
  });
});
