import { STORAGE_NAMESPACE } from '../../../shared/persistence/browser/browser-persistence';
import { PlannedMeal } from '../../domain/planned-meal';
import { PlannedMealRepository } from '../../domain/planned-meal.repository';

/** localStorage key holding the planned meals as a JSON array. */
export const PLANNED_MEALS_STORAGE_KEY = `${STORAGE_NAMESPACE}planned-meals`;

/** localStorage implementation, used when the app runs in a regular browser. */
export class BrowserPlannedMealRepository extends PlannedMealRepository {
  constructor(private readonly storage: Storage = globalThis.localStorage) {
    super();
  }

  async listBetween(from: string, to: string): Promise<PlannedMeal[]> {
    return this.read()
      .filter((meal) => meal.date >= from && meal.date <= to)
      .sort((a, b) => a.date.localeCompare(b.date) || a.position - b.position);
  }

  async add(meal: PlannedMeal): Promise<void> {
    const meals = this.read();
    // Same rule as the UNIQUE (date, dish_id) constraint of the SQLite table.
    if (meals.some((item) => item.date === meal.date && item.dishId === meal.dishId)) {
      throw new Error(`The dish is already planned on ${meal.date}`);
    }
    this.write([...meals, meal]);
  }

  async move(id: string, date: string, position: number): Promise<void> {
    this.write(this.read().map((item) => (item.id === id ? { ...item, date, position } : item)));
  }

  async remove(id: string): Promise<void> {
    this.write(this.read().filter((item) => item.id !== id));
  }

  async removeByDish(dishId: string): Promise<void> {
    this.write(this.read().filter((item) => item.dishId !== dishId));
  }

  async countByDish(dishId: string): Promise<number> {
    return this.read().filter((item) => item.dishId === dishId).length;
  }

  private read(): PlannedMeal[] {
    const json = this.storage.getItem(PLANNED_MEALS_STORAGE_KEY);
    return json === null ? [] : (JSON.parse(json) as PlannedMeal[]);
  }

  private write(meals: readonly PlannedMeal[]): void {
    const records = meals.map(({ id, date, dishId, position }) => ({ id, date, dishId, position }));
    this.storage.setItem(PLANNED_MEALS_STORAGE_KEY, JSON.stringify(records));
  }
}
