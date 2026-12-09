import type Database from '@tauri-apps/plugin-sql';
import { PlannedMeal } from '../../domain/planned-meal';
import { PlannedMealRepository } from '../../domain/planned-meal.repository';

/** The part of the `tauri-plugin-sql` handle this repository needs. */
export type PlannedMealDatabase = Pick<Database, 'select' | 'execute'>;

interface PlannedMealRow {
  id: string;
  date: string;
  dish_id: string;
  position: number;
}

/**
 * SQLite implementation (table `planned_meals`, migration 3 in `src-tauri/src/lib.rs`).
 *
 * Every method is ONE statement: the plugin runs each `execute` on a pooled connection and
 * carries no transaction between calls, so several statements would not be atomic.
 * `UNIQUE (date, dish_id)` backs up the rule that a day holds a dish at most once.
 */
export class SqlitePlannedMealRepository extends PlannedMealRepository {
  /** @param database resolved on every call, because the handle only exists after `init()`. */
  constructor(private readonly database: () => PlannedMealDatabase) {
    super();
  }

  async listBetween(from: string, to: string): Promise<PlannedMeal[]> {
    const rows = await this.database().select<PlannedMealRow[]>(
      'SELECT id, date, dish_id, position FROM planned_meals WHERE date BETWEEN $1 AND $2 ORDER BY date, position',
      [from, to],
    );
    return rows.map((row) => ({
      id: row.id,
      date: row.date,
      dishId: row.dish_id,
      position: row.position,
    }));
  }

  async add({ id, date, dishId, position }: PlannedMeal): Promise<void> {
    await this.database().execute(
      'INSERT INTO planned_meals (id, date, dish_id, position) VALUES ($1, $2, $3, $4)',
      [id, date, dishId, position],
    );
  }

  async move(id: string, date: string, position: number): Promise<void> {
    await this.database().execute(
      'UPDATE planned_meals SET date = $1, position = $2 WHERE id = $3',
      [date, position, id],
    );
  }

  async remove(id: string): Promise<void> {
    await this.database().execute('DELETE FROM planned_meals WHERE id = $1', [id]);
  }

  async removeByDish(dishId: string): Promise<void> {
    await this.database().execute('DELETE FROM planned_meals WHERE dish_id = $1', [dishId]);
  }

  async countByDish(dishId: string): Promise<number> {
    const rows = await this.database().select<{ count: number }[]>(
      'SELECT COUNT(*) AS count FROM planned_meals WHERE dish_id = $1',
      [dishId],
    );
    return rows[0]?.count ?? 0;
  }
}
