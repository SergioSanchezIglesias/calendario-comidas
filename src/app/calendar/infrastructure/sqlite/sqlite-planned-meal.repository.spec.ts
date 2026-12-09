import { PlannedMealDatabase, SqlitePlannedMealRepository } from './sqlite-planned-meal.repository';

interface Call {
  method: 'select' | 'execute';
  query: string;
  bindValues?: unknown[];
}

/** Records every statement and answers `select` with the given rows. */
class FakeDatabase {
  readonly calls: Call[] = [];
  constructor(private readonly rows: unknown[] = []) {}

  async select<T>(query: string, bindValues?: unknown[]): Promise<T> {
    this.calls.push({ method: 'select', query, bindValues });
    return this.rows as T;
  }

  async execute(query: string, bindValues?: unknown[]) {
    this.calls.push({ method: 'execute', query, bindValues });
    return { rowsAffected: 1, lastInsertId: 0 };
  }
}

function repositoryWith(database: FakeDatabase): SqlitePlannedMealRepository {
  return new SqlitePlannedMealRepository(() => database as PlannedMealDatabase);
}

describe('SqlitePlannedMealRepository', () => {
  it('lists the meals between two dates, inclusive, in day and position order', async () => {
    const database = new FakeDatabase([
      { id: 'a', date: '2026-12-01', dish_id: 'paella', position: 0 },
      { id: 'b', date: '2026-12-31', dish_id: 'flan', position: 1 },
    ]);

    const meals = await repositoryWith(database).listBetween('2026-12-01', '2026-12-31');

    expect(meals).toEqual([
      { id: 'a', date: '2026-12-01', dishId: 'paella', position: 0 },
      { id: 'b', date: '2026-12-31', dishId: 'flan', position: 1 },
    ]);
    expect(database.calls).toEqual([
      {
        method: 'select',
        query:
          'SELECT id, date, dish_id, position FROM planned_meals WHERE date BETWEEN $1 AND $2 ORDER BY date, position',
        bindValues: ['2026-12-01', '2026-12-31'],
      },
    ]);
  });

  it('inserts a meal in one statement', async () => {
    const database = new FakeDatabase();

    await repositoryWith(database).add({
      id: 'a',
      date: '2026-12-09',
      dishId: 'paella',
      position: 2,
    });

    expect(database.calls).toEqual([
      {
        method: 'execute',
        query: 'INSERT INTO planned_meals (id, date, dish_id, position) VALUES ($1, $2, $3, $4)',
        bindValues: ['a', '2026-12-09', 'paella', 2],
      },
    ]);
  });

  it('moves a meal to a day and position in one statement', async () => {
    const database = new FakeDatabase();

    await repositoryWith(database).move('a', '2026-12-10', 3);

    expect(database.calls).toEqual([
      {
        method: 'execute',
        query: 'UPDATE planned_meals SET date = $1, position = $2 WHERE id = $3',
        bindValues: ['2026-12-10', 3, 'a'],
      },
    ]);
  });

  it('removes a meal by id', async () => {
    const database = new FakeDatabase();

    await repositoryWith(database).remove('a');

    expect(database.calls).toEqual([
      { method: 'execute', query: 'DELETE FROM planned_meals WHERE id = $1', bindValues: ['a'] },
    ]);
  });

  it('removes every meal of a dish in one statement', async () => {
    const database = new FakeDatabase();

    await repositoryWith(database).removeByDish('paella');

    expect(database.calls).toEqual([
      {
        method: 'execute',
        query: 'DELETE FROM planned_meals WHERE dish_id = $1',
        bindValues: ['paella'],
      },
    ]);
  });

  it('counts the meals of a dish', async () => {
    const database = new FakeDatabase([{ count: 3 }]);

    expect(await repositoryWith(database).countByDish('paella')).toBe(3);
    expect(database.calls).toEqual([
      {
        method: 'select',
        query: 'SELECT COUNT(*) AS count FROM planned_meals WHERE dish_id = $1',
        bindValues: ['paella'],
      },
    ]);
  });

  it('counts 0 when the database answers with no row', async () => {
    expect(await repositoryWith(new FakeDatabase([])).countByDish('paella')).toBe(0);
  });

  it('asks for the database on each call, not when it is constructed', async () => {
    let opened = false;
    const database = new FakeDatabase();
    const repository = new SqlitePlannedMealRepository(() => {
      if (!opened) throw new Error('not open');
      return database as PlannedMealDatabase;
    });

    await expect(repository.listBetween('2026-12-01', '2026-12-31')).rejects.toThrow('not open');
    opened = true;

    await expect(repository.listBetween('2026-12-01', '2026-12-31')).resolves.toEqual([]);
  });
});
