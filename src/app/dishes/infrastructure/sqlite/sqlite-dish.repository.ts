import type Database from '@tauri-apps/plugin-sql';
import { Dish, DishIngredient } from '../../domain/dish';
import { dishNameKey } from '../../domain/dish-name';
import { DishRepository } from '../../domain/dish.repository';

/** The part of the `tauri-plugin-sql` handle this repository needs. */
export type DishDatabase = Pick<Database, 'select' | 'execute'>;

interface DishRow {
  id: string;
  name: string;
  name_key: string;
  /** JSON array of the lines of the dish. */
  ingredients: string;
}

/**
 * SQLite implementation (table `dishes`, migration 2 in `src-tauri/src/lib.rs`).
 *
 * The lines live in the JSON column `ingredients`, so a dish and its lines are saved by ONE
 * statement: the plugin runs each `execute` on a pooled connection and carries no transaction
 * between calls, so several statements would not be atomic.
 * `name_key` is the domain comparison key; its UNIQUE constraint backs up the duplicate check.
 * `list()` rewrites the keys stored with an older rule of the key, so no SQL migration is needed
 * when the rule changes (as long as the new rule only splits keys, never merges them).
 * The rewrite is best effort: a failed write is only warned about, so it never fails the read, and
 * the key is rewritten by a later `list()`.
 */
export class SqliteDishRepository extends DishRepository {
  /** @param database resolved on every call, because the handle only exists after `init()`. */
  constructor(private readonly database: () => DishDatabase) {
    super();
  }

  async list(): Promise<Dish[]> {
    const rows = await this.database().select<DishRow[]>(
      'SELECT id, name, name_key, ingredients FROM dishes',
    );
    for (const row of rows) {
      const key = dishNameKey(row.name);
      if (row.name_key === key) continue;
      try {
        await this.database().execute('UPDATE dishes SET name_key = $1 WHERE id = $2', [key, row.id]);
      } catch (cause) {
        console.warn(`Could not rewrite name_key of dishes row ${row.id}`, cause);
      }
    }
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      ingredients: JSON.parse(row.ingredients) as DishIngredient[],
    }));
  }

  async create({ id, name, ingredients }: Dish): Promise<void> {
    await this.database().execute(
      'INSERT INTO dishes (id, name, name_key, ingredients) VALUES ($1, $2, $3, $4)',
      [id, name, dishNameKey(name), linesJson(ingredients)],
    );
  }

  async update({ id, name, ingredients }: Dish): Promise<void> {
    await this.database().execute(
      'UPDATE dishes SET name = $1, name_key = $2, ingredients = $3 WHERE id = $4',
      [name, dishNameKey(name), linesJson(ingredients), id],
    );
  }

  async delete(id: string): Promise<void> {
    await this.database().execute('DELETE FROM dishes WHERE id = $1', [id]);
  }
}

function linesJson(lines: readonly DishIngredient[]): string {
  return JSON.stringify(
    lines.map(({ ingredientId, quantity, unit }) => ({ ingredientId, quantity, unit })),
  );
}
