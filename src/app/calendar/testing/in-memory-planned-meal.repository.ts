import { PlannedMeal } from '../domain/planned-meal';
import { PlannedMealRepository } from '../domain/planned-meal.repository';

/** Test double for `PlannedMealRepository`. Set `failure` to make every call reject. */
export class InMemoryPlannedMealRepository extends PlannedMealRepository {
  failure: Error | null = null;
  /** Number of `add`, `move`, `remove` and `removeByDish` calls received, including failed ones. */
  writes = 0;
  /** The `[from, to]` of every `listBetween` call. */
  readonly ranges: [string, string][] = [];
  private items: PlannedMeal[];
  private delayNext = false;
  private release: (() => void) | null = null;

  constructor(items: readonly PlannedMeal[] = []) {
    super();
    this.items = [...items];
  }

  /** Current stored meals, in insertion order. */
  stored(): readonly PlannedMeal[] {
    return [...this.items];
  }

  /** Makes the next `listBetween` wait until `releaseDelayed()` is called. */
  delayNextList(): void {
    this.delayNext = true;
  }

  releaseDelayed(): void {
    this.release?.();
    this.release = null;
  }

  async listBetween(from: string, to: string): Promise<PlannedMeal[]> {
    this.ranges.push([from, to]);
    if (this.delayNext) {
      this.delayNext = false;
      await new Promise<void>((resolve) => (this.release = resolve));
    }
    this.failIfRequested();
    return this.items
      .filter((meal) => meal.date >= from && meal.date <= to)
      .sort((a, b) => a.date.localeCompare(b.date) || a.position - b.position);
  }

  async add(meal: PlannedMeal): Promise<void> {
    this.writes += 1;
    this.failIfRequested();
    if (this.items.some((item) => item.date === meal.date && item.dishId === meal.dishId)) {
      throw new Error('UNIQUE constraint failed: planned_meals.date, planned_meals.dish_id');
    }
    this.items.push(meal);
  }

  async move(id: string, date: string, position: number): Promise<void> {
    this.writes += 1;
    this.failIfRequested();
    this.items = this.items.map((item) => (item.id === id ? { ...item, date, position } : item));
  }

  async remove(id: string): Promise<void> {
    this.writes += 1;
    this.failIfRequested();
    this.items = this.items.filter((item) => item.id !== id);
  }

  async removeByDish(dishId: string): Promise<void> {
    this.writes += 1;
    this.failIfRequested();
    this.items = this.items.filter((item) => item.dishId !== dishId);
  }

  async countByDish(dishId: string): Promise<number> {
    this.failIfRequested();
    return this.items.filter((item) => item.dishId === dishId).length;
  }

  private failIfRequested(): void {
    if (this.failure) throw this.failure;
  }
}
