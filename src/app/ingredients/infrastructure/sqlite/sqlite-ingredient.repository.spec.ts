import { IngredientDatabase, SqliteIngredientRepository } from './sqlite-ingredient.repository';

interface Call {
  method: 'select' | 'execute';
  query: string;
  bindValues?: unknown[];
}

/**
 * Records every statement and answers `select` with the given rows. An `execute` whose last bind
 * value is one of `failingIds` is recorded and then rejected.
 */
class FakeDatabase {
  readonly calls: Call[] = [];
  constructor(
    private readonly rows: unknown[] = [],
    private readonly failingIds: readonly string[] = [],
  ) {}

  async select<T>(query: string, bindValues?: unknown[]): Promise<T> {
    this.calls.push({ method: 'select', query, bindValues });
    return this.rows as T;
  }

  async execute(query: string, bindValues?: unknown[]) {
    this.calls.push({ method: 'execute', query, bindValues });
    if (this.failingIds.includes(bindValues?.at(-1) as string)) throw new Error('database is locked');
    return { rowsAffected: 1, lastInsertId: 0 };
  }
}

function repositoryWith(database: FakeDatabase): SqliteIngredientRepository {
  return new SqliteIngredientRepository(() => database as IngredientDatabase);
}

describe('SqliteIngredientRepository', () => {
  it('maps the rows of the ingredients table to ingredients', async () => {
    const database = new FakeDatabase([
      { id: 'sugar', name: 'Azúcar', name_key: 'azucar', unit_type: 'mass' },
      { id: 'milk', name: 'Leche', name_key: 'leche', unit_type: 'volume' },
    ]);

    const ingredients = await repositoryWith(database).list();

    expect(ingredients).toEqual([
      { id: 'sugar', name: 'Azúcar', unitType: 'mass' },
      { id: 'milk', name: 'Leche', unitType: 'volume' },
    ]);
    expect(database.calls).toEqual([
      {
        method: 'select',
        query: 'SELECT id, name, name_key, unit_type FROM ingredients',
        bindValues: undefined,
      },
    ]);
  });

  it('rewrites on list only the comparison keys stored with an older rule', async () => {
    const database = new FakeDatabase([
      { id: 'year', name: 'Año', name_key: 'ano', unit_type: 'unit' },
      { id: 'sugar', name: 'Azúcar', name_key: 'azucar', unit_type: 'mass' },
    ]);

    const ingredients = await repositoryWith(database).list();

    expect(ingredients).toEqual([
      { id: 'year', name: 'Año', unitType: 'unit' },
      { id: 'sugar', name: 'Azúcar', unitType: 'mass' },
    ]);
    expect(database.calls.filter((call) => call.method === 'execute')).toEqual([
      {
        method: 'execute',
        query: 'UPDATE ingredients SET name_key = $1 WHERE id = $2',
        bindValues: ['año', 'year'],
      },
    ]);
  });

  it('still lists every row when rewriting a comparison key fails, and warns about it', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const database = new FakeDatabase(
      [
        { id: 'year', name: 'Año', name_key: 'ano', unit_type: 'unit' },
        { id: 'pineapple', name: 'Piña', name_key: 'pina', unit_type: 'unit' },
      ],
      ['year'],
    );

    const listed = await repositoryWith(database).list();

    expect(listed).toEqual([
      { id: 'year', name: 'Año', unitType: 'unit' },
      { id: 'pineapple', name: 'Piña', unitType: 'unit' },
    ]);
    expect(database.calls.filter((call) => call.method === 'execute')).toEqual([
      {
        method: 'execute',
        query: 'UPDATE ingredients SET name_key = $1 WHERE id = $2',
        bindValues: ['año', 'year'],
      },
      {
        method: 'execute',
        query: 'UPDATE ingredients SET name_key = $1 WHERE id = $2',
        bindValues: ['piña', 'pineapple'],
      },
    ]);
    expect(warn).toHaveBeenCalledTimes(1);
    const warning = warn.mock.calls[0].join(' ');
    expect(warning).toContain('ingredients');
    expect(warning).toContain('year');
    expect(warning).not.toContain('Año');
    warn.mockRestore();
  });

  it('writes nothing on list when every stored comparison key is current', async () => {
    const database = new FakeDatabase([
      { id: 'year', name: 'Año', name_key: 'año', unit_type: 'unit' },
      { id: 'sugar', name: 'Azúcar', name_key: 'azucar', unit_type: 'mass' },
    ]);

    await repositoryWith(database).list();

    expect(database.calls.filter((call) => call.method === 'execute')).toEqual([]);
  });

  it('inserts the name as typed together with its comparison key', async () => {
    const database = new FakeDatabase();

    await repositoryWith(database).create({ id: 'sugar', name: 'Azúcar Moreno', unitType: 'mass' });

    expect(database.calls).toEqual([
      {
        method: 'execute',
        query: 'INSERT INTO ingredients (id, name, name_key, unit_type) VALUES ($1, $2, $3, $4)',
        bindValues: ['sugar', 'Azúcar Moreno', 'azucar moreno', 'mass'],
      },
    ]);
  });

  it('updates name, comparison key and unit type by id', async () => {
    const database = new FakeDatabase();

    await repositoryWith(database).update({ id: 'sugar', name: 'Panela', unitType: 'unit' });

    expect(database.calls).toEqual([
      {
        method: 'execute',
        query: 'UPDATE ingredients SET name = $1, name_key = $2, unit_type = $3 WHERE id = $4',
        bindValues: ['Panela', 'panela', 'unit', 'sugar'],
      },
    ]);
  });

  it('deletes by id', async () => {
    const database = new FakeDatabase();

    await repositoryWith(database).delete('sugar');

    expect(database.calls).toEqual([
      { method: 'execute', query: 'DELETE FROM ingredients WHERE id = $1', bindValues: ['sugar'] },
    ]);
  });

  it('asks for the database on each call, not when it is constructed', async () => {
    let opened = false;
    const database = new FakeDatabase();
    const repository = new SqliteIngredientRepository(() => {
      if (!opened) throw new Error('not open');
      return database as IngredientDatabase;
    });

    await expect(repository.list()).rejects.toThrow('not open');
    opened = true;

    await expect(repository.list()).resolves.toEqual([]);
  });
});
