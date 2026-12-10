import { Dish } from '../../domain/dish';
import { DishDatabase, SqliteDishRepository } from './sqlite-dish.repository';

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

function repositoryWith(database: FakeDatabase): SqliteDishRepository {
  return new SqliteDishRepository(() => database as DishDatabase);
}

const PAELLA: Dish = {
  id: 'paella',
  name: 'Paella Valenciana',
  ingredients: [
    { ingredientId: 'rice', quantity: 0.5, unit: 'kg' },
    { ingredientId: 'tomato', quantity: 2, unit: 'ud' },
  ],
};
const PAELLA_LINES_JSON =
  '[{"ingredientId":"rice","quantity":0.5,"unit":"kg"},{"ingredientId":"tomato","quantity":2,"unit":"ud"}]';

describe('SqliteDishRepository', () => {
  it('maps the rows of the dishes table to dishes, parsing the JSON lines', async () => {
    const database = new FakeDatabase([
      {
        id: 'paella',
        name: 'Paella Valenciana',
        name_key: 'paella valenciana',
        ingredients: PAELLA_LINES_JSON,
      },
      { id: 'empty', name: 'Vacío', name_key: 'vacio', ingredients: '[]' },
    ]);

    const dishes = await repositoryWith(database).list();

    expect(dishes).toEqual([PAELLA, { id: 'empty', name: 'Vacío', ingredients: [] }]);
    expect(database.calls).toEqual([
      {
        method: 'select',
        query: 'SELECT id, name, name_key, ingredients FROM dishes',
        bindValues: undefined,
      },
    ]);
  });

  it('rewrites on list only the comparison keys stored with an older rule', async () => {
    const database = new FakeDatabase([
      { id: 'year', name: 'Año', name_key: 'ano', ingredients: '[]' },
      { id: 'empty', name: 'Vacío', name_key: 'vacio', ingredients: '[]' },
    ]);

    const dishes = await repositoryWith(database).list();

    expect(dishes).toEqual([
      { id: 'year', name: 'Año', ingredients: [] },
      { id: 'empty', name: 'Vacío', ingredients: [] },
    ]);
    expect(database.calls.filter((call) => call.method === 'execute')).toEqual([
      {
        method: 'execute',
        query: 'UPDATE dishes SET name_key = $1 WHERE id = $2',
        bindValues: ['año', 'year'],
      },
    ]);
  });

  it('still lists every row when rewriting a comparison key fails, and warns about it', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const database = new FakeDatabase(
      [
        { id: 'year', name: 'Año', name_key: 'ano', ingredients: '[]' },
        { id: 'pineapple', name: 'Piña', name_key: 'pina', ingredients: '[]' },
      ],
      ['year'],
    );

    const listed = await repositoryWith(database).list();

    expect(listed).toEqual([
      { id: 'year', name: 'Año', ingredients: [] },
      { id: 'pineapple', name: 'Piña', ingredients: [] },
    ]);
    expect(database.calls.filter((call) => call.method === 'execute')).toEqual([
      {
        method: 'execute',
        query: 'UPDATE dishes SET name_key = $1 WHERE id = $2',
        bindValues: ['año', 'year'],
      },
      {
        method: 'execute',
        query: 'UPDATE dishes SET name_key = $1 WHERE id = $2',
        bindValues: ['piña', 'pineapple'],
      },
    ]);
    expect(warn).toHaveBeenCalledTimes(1);
    const warning = warn.mock.calls[0].join(' ');
    expect(warning).toContain('dishes');
    expect(warning).toContain('year');
    expect(warning).not.toContain('Año');
    warn.mockRestore();
  });

  it('writes nothing on list when every stored comparison key is current', async () => {
    const database = new FakeDatabase([
      { id: 'year', name: 'Año', name_key: 'año', ingredients: '[]' },
      { id: 'empty', name: 'Vacío', name_key: 'vacio', ingredients: '[]' },
    ]);

    await repositoryWith(database).list();

    expect(database.calls.filter((call) => call.method === 'execute')).toEqual([]);
  });

  it('inserts the dish with its comparison key and its lines as JSON, in one statement', async () => {
    const database = new FakeDatabase();

    await repositoryWith(database).create(PAELLA);

    expect(database.calls).toEqual([
      {
        method: 'execute',
        query: 'INSERT INTO dishes (id, name, name_key, ingredients) VALUES ($1, $2, $3, $4)',
        bindValues: ['paella', 'Paella Valenciana', 'paella valenciana', PAELLA_LINES_JSON],
      },
    ]);
  });

  it('updates name, comparison key and lines by id, in one statement', async () => {
    const database = new FakeDatabase();

    await repositoryWith(database).update({
      id: 'paella',
      name: 'Arroz Caldoso',
      ingredients: [{ ingredientId: 'rice', quantity: 300, unit: 'g' }],
    });

    expect(database.calls).toEqual([
      {
        method: 'execute',
        query: 'UPDATE dishes SET name = $1, name_key = $2, ingredients = $3 WHERE id = $4',
        bindValues: [
          'Arroz Caldoso',
          'arroz caldoso',
          '[{"ingredientId":"rice","quantity":300,"unit":"g"}]',
          'paella',
        ],
      },
    ]);
  });

  it('reads back the lines it wrote', async () => {
    const writer = new FakeDatabase();
    await repositoryWith(writer).create(PAELLA);
    const [id, name, , ingredients] = writer.calls[0].bindValues as string[];

    const dishes = await repositoryWith(new FakeDatabase([{ id, name, ingredients }])).list();

    expect(dishes).toEqual([PAELLA]);
  });

  it('deletes by id', async () => {
    const database = new FakeDatabase();

    await repositoryWith(database).delete('paella');

    expect(database.calls).toEqual([
      { method: 'execute', query: 'DELETE FROM dishes WHERE id = $1', bindValues: ['paella'] },
    ]);
  });

  it('asks for the database on each call, not when it is constructed', async () => {
    let opened = false;
    const database = new FakeDatabase();
    const repository = new SqliteDishRepository(() => {
      if (!opened) throw new Error('not open');
      return database as DishDatabase;
    });

    await expect(repository.list()).rejects.toThrow('not open');
    opened = true;

    await expect(repository.list()).resolves.toEqual([]);
  });
});
