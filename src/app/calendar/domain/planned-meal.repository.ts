import { PlannedMeal } from './planned-meal';

/**
 * Storage port for the planned meals. Implementations live in `infrastructure/`;
 * nothing here may depend on Tauri, Angular or browser APIs.
 * Every method is one atomic write or read. Dates are local `'YYYY-MM-DD'` strings.
 */
export abstract class PlannedMealRepository {
  /** Meals from `from` to `to`, both included, ordered by date and position. */
  abstract listBetween(from: string, to: string): Promise<PlannedMeal[]>;
  /** Rejects when the dish is already planned on that day. */
  abstract add(meal: PlannedMeal): Promise<void>;
  abstract move(id: string, date: string, position: number): Promise<void>;
  abstract remove(id: string): Promise<void>;
  /** Removes the dish from every day. */
  abstract removeByDish(dishId: string): Promise<void>;
  /** Number of days the dish is planned on. */
  abstract countByDish(dishId: string): Promise<number>;
}
