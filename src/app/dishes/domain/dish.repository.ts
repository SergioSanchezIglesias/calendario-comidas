import { Dish } from './dish';

/**
 * Storage port for dishes. Implementations live in `infrastructure/`;
 * nothing here may depend on Tauri, Angular or browser APIs.
 * `create` and `update` store the dish together with its lines, atomically.
 */
export abstract class DishRepository {
  abstract list(): Promise<Dish[]>;
  abstract create(dish: Dish): Promise<void>;
  abstract update(dish: Dish): Promise<void>;
  abstract delete(id: string): Promise<void>;
}
