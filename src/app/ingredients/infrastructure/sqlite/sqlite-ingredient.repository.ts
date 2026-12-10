import type Database from '@tauri-apps/plugin-sql';
import { Ingredient, UnitType } from '../../domain/ingredient';
import { ingredientNameKey } from '../../domain/ingredient-name';
import { IngredientRepository } from '../../domain/ingredient.repository';

/** The part of the `tauri-plugin-sql` handle this repository needs. */
export type IngredientDatabase = Pick<Database, 'select' | 'execute'>;

interface IngredientRow {
  id: string;
  name: string;
  name_key: string;
  unit_type: UnitType;
}

/**
 * SQLite implementation (table `ingredients`, migration 1 in `src-tauri/src/lib.rs`).
 * `name_key` is the domain comparison key; its UNIQUE constraint backs up the duplicate check.
 * `list()` rewrites the keys stored with an older rule of the key, so no SQL migration is needed
 * when the rule changes (as long as the new rule only splits keys, never merges them).
 * The rewrite is best effort: a failed write is only warned about, so it never fails the read, and
 * the key is rewritten by a later `list()`.
 */
export class SqliteIngredientRepository extends IngredientRepository {
  /** @param database resolved on every call, because the handle only exists after `init()`. */
  constructor(private readonly database: () => IngredientDatabase) {
    super();
  }

  async list(): Promise<Ingredient[]> {
    const rows = await this.database().select<IngredientRow[]>(
      'SELECT id, name, name_key, unit_type FROM ingredients',
    );
    for (const row of rows) {
      const key = ingredientNameKey(row.name);
      if (row.name_key === key) continue;
      try {
        await this.database().execute('UPDATE ingredients SET name_key = $1 WHERE id = $2', [
          key,
          row.id,
        ]);
      } catch (cause) {
        console.warn(`Could not rewrite name_key of ingredients row ${row.id}`, cause);
      }
    }
    return rows.map((row) => ({ id: row.id, name: row.name, unitType: row.unit_type }));
  }

  async create({ id, name, unitType }: Ingredient): Promise<void> {
    await this.database().execute(
      'INSERT INTO ingredients (id, name, name_key, unit_type) VALUES ($1, $2, $3, $4)',
      [id, name, ingredientNameKey(name), unitType],
    );
  }

  async update({ id, name, unitType }: Ingredient): Promise<void> {
    await this.database().execute(
      'UPDATE ingredients SET name = $1, name_key = $2, unit_type = $3 WHERE id = $4',
      [name, ingredientNameKey(name), unitType, id],
    );
  }

  async delete(id: string): Promise<void> {
    await this.database().execute('DELETE FROM ingredients WHERE id = $1', [id]);
  }
}
