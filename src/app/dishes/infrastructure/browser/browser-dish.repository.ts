import { STORAGE_NAMESPACE } from '../../../shared/persistence/browser/browser-persistence';
import { Dish } from '../../domain/dish';
import { DishRepository } from '../../domain/dish.repository';

/** localStorage key holding the dishes as a JSON array. */
export const DISHES_STORAGE_KEY = `${STORAGE_NAMESPACE}dishes`;

/** localStorage implementation, used when the app runs in a regular browser. */
export class BrowserDishRepository extends DishRepository {
  constructor(private readonly storage: Storage = globalThis.localStorage) {
    super();
  }

  async list(): Promise<Dish[]> {
    return this.read();
  }

  async create(dish: Dish): Promise<void> {
    this.write([...this.read(), dish]);
  }

  async update(dish: Dish): Promise<void> {
    this.write(this.read().map((item) => (item.id === dish.id ? dish : item)));
  }

  async delete(id: string): Promise<void> {
    this.write(this.read().filter((item) => item.id !== id));
  }

  private read(): Dish[] {
    const json = this.storage.getItem(DISHES_STORAGE_KEY);
    return json === null ? [] : (JSON.parse(json) as Dish[]);
  }

  private write(dishes: readonly Dish[]): void {
    const records = dishes.map(({ id, name, ingredients }) => ({
      id,
      name,
      ingredients: ingredients.map(({ ingredientId, quantity, unit }) => ({ ingredientId, quantity, unit })),
    }));
    this.storage.setItem(DISHES_STORAGE_KEY, JSON.stringify(records));
  }
}
