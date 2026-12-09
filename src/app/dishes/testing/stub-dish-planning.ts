import { DishPlanning } from '../domain/dish-planning';

/** Test double for `DishPlanning`. Set `failure` to make every call reject. */
export class StubDishPlanning extends DishPlanning {
  failure: Error | null = null;
  /** Ids of the dishes unplanned so far, in call order. */
  readonly unplanned: string[] = [];
  private readonly days: Record<string, number>;

  /** @param daysByDishId days each dish is planned on; dishes not listed are not planned. */
  constructor(daysByDishId: Record<string, number> = {}) {
    super();
    this.days = { ...daysByDishId };
  }

  async plannedDaysCount(dishId: string): Promise<number> {
    if (this.failure) throw this.failure;
    return this.days[dishId] ?? 0;
  }

  async unplan(dishId: string): Promise<void> {
    if (this.failure) throw this.failure;
    this.unplanned.push(dishId);
    delete this.days[dishId];
  }
}
