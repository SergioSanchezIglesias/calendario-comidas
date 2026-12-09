/**
 * Port answering where a dish is planned. Implemented by the features that reference dishes
 * (the calendar), so this feature never depends on them.
 */
export abstract class DishPlanning {
  /** Number of calendar days the dish is planned on. 0 when it is not planned. */
  abstract plannedDaysCount(dishId: string): Promise<number>;
  /** Removes the dish from every day of the calendar. */
  abstract unplan(dishId: string): Promise<void>;
}
