import { Dish } from '../domain/dish';
import { DishRepository } from '../domain/dish.repository';

/** Test double for `DishRepository`. Set `failure` to make every call reject. */
export class InMemoryDishRepository extends DishRepository {
  failure: Error | null = null;
  /** Number of `create` and `update` calls received, including failed ones. */
  saves = 0;
  private items: Dish[];

  constructor(items: readonly Dish[] = []) {
    super();
    this.items = [...items];
  }

  /** Current stored dishes, in insertion order. */
  stored(): readonly Dish[] {
    return [...this.items];
  }

  async list(): Promise<Dish[]> {
    this.failIfRequested();
    return [...this.items];
  }

  async create(dish: Dish): Promise<void> {
    this.saves += 1;
    this.failIfRequested();
    this.items.push(dish);
  }

  async update(dish: Dish): Promise<void> {
    this.saves += 1;
    this.failIfRequested();
    this.items = this.items.map((item) => (item.id === dish.id ? dish : item));
  }

  async delete(id: string): Promise<void> {
    this.failIfRequested();
    this.items = this.items.filter((item) => item.id !== id);
  }

  private failIfRequested(): void {
    if (this.failure) throw this.failure;
  }
}
