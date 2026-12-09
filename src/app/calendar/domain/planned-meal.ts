/** A dish planned on a day of the calendar. */
export interface PlannedMeal {
  readonly id: string;
  /** Local date, `'YYYY-MM-DD'` (see `local-date.ts`). */
  readonly date: string;
  /** References the dish by id, so renaming it shows in the calendar. */
  readonly dishId: string;
  /** Order inside the day, ascending. Positions of a day need not be consecutive. */
  readonly position: number;
}

/** Order of the meals of a day. */
export function byPosition(a: PlannedMeal, b: PlannedMeal): number {
  return a.position - b.position;
}

/** A day holds a dish at most once. */
export function hasDish(mealsOfDay: readonly PlannedMeal[], dishId: string): boolean {
  return mealsOfDay.some((meal) => meal.dishId === dishId);
}

/** Position that places a meal after every meal of the day; 0 for an empty day. */
export function nextPosition(mealsOfDay: readonly PlannedMeal[]): number {
  return mealsOfDay.reduce((next, meal) => Math.max(next, meal.position + 1), 0);
}
