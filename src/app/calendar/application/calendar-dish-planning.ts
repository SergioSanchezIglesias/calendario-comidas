import { Injectable, inject } from '@angular/core';
import { DishPlanning } from '../../dishes/domain/dish-planning';
import { PlannedMealRepository } from '../domain/planned-meal.repository';

/** Tells the dish catalog where a dish is planned, and unplans it, on the stored calendar. */
@Injectable()
export class CalendarDishPlanning extends DishPlanning {
  private readonly repository = inject(PlannedMealRepository);

  plannedDaysCount(dishId: string): Promise<number> {
    // A day holds a dish at most once, so its meals are its days.
    return this.repository.countByDish(dishId);
  }

  unplan(dishId: string): Promise<void> {
    return this.repository.removeByDish(dishId);
  }
}
