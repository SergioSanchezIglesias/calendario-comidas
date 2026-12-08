import type Database from '@tauri-apps/plugin-sql';
import { Ingredient, UnitType } from '../../domain/ingredient';
import { ingredientNameKey } from '../../domain/ingredient-name';
import { IngredientRepository } from '../../domain/ingredient.repository';

/** The part of the `tauri-plugin-sql` handle this repository needs. */
export type IngredientDatabase = Pick<Database, 'select' | 'execute'>;

interface IngredientRow {
  id: string;
  name: string;
  unit_type: UnitType;
}

/**
 * SQLite implementation (table `ingredients`, migration 1 in `src-tauri/src/lib.rs`).
 * `name_key` is the domain comparison key; its UNIQUE constraint backs up the duplicate check.
 */
export class SqliteIngredientRepository extends IngredientRepository {
  /** @param database resolved on every call, because the handle only exists after `init()`. */
  constructor(private readonly database: () => IngredientDatabase) {
    super();
  }

  async list(): Promise<Ingredient[]> {
    const rows = await this.database().select<IngredientRow[]>(
      'SELECT id, name, unit_type FROM ingredients',
    );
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
