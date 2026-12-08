import { TestBed } from '@angular/core/testing';
import { Ingredient } from '../domain/ingredient';
import { DuplicateIngredientNameError, InvalidIngredientNameError } from '../domain/ingredient-errors';
import { IngredientRepository } from '../domain/ingredient.repository';
import { InMemoryIngredientRepository } from '../testing/in-memory-ingredient.repository';
import { IngredientCatalog } from './ingredient-catalog';

const SUGAR: Ingredient = { id: 'sugar', name: 'Azúcar', unitType: 'mass' };
const MILK: Ingredient = { id: 'milk', name: 'Leche', unitType: 'volume' };

async function catalogWith(repository: IngredientRepository): Promise<IngredientCatalog> {
  TestBed.configureTestingModule({
    providers: [IngredientCatalog, { provide: IngredientRepository, useValue: repository }],
  });
  const catalog = TestBed.inject(IngredientCatalog);
  await catalog.load();
  return catalog;
}

function names(catalog: IngredientCatalog): string[] {
  return catalog.ingredients().map((ingredient) => ingredient.name);
}

describe('IngredientCatalog', () => {
  it('lists the stored ingredients sorted alphabetically in Spanish, ignoring case and accents', async () => {
    const repository = new InMemoryIngredientRepository([
      { id: '1', name: 'Zanahoria', unitType: 'unit' },
      { id: '2', name: 'arroz', unitType: 'mass' },
      { id: '3', name: 'Ácido cítrico', unitType: 'mass' },
      { id: '4', name: 'Leche', unitType: 'volume' },
      { id: '5', name: 'Ñora', unitType: 'unit' },
      { id: '6', name: 'Nuez', unitType: 'unit' },
      { id: '7', name: 'Oliva', unitType: 'unit' },
    ]);

    const catalog = await catalogWith(repository);

    expect(names(catalog)).toEqual([
      'Ácido cítrico',
      'arroz',
      'Leche',
      'Nuez',
      'Ñora',
      'Oliva',
      'Zanahoria',
    ]);
    expect(catalog.error()).toBeNull();
  });

  it('creates an ingredient with a generated id and the name as typed after trim/collapse', async () => {
    const repository = new InMemoryIngredientRepository([MILK]);
    const catalog = await catalogWith(repository);

    await expect(catalog.create('  Aceite   de oliva ', 'volume')).resolves.toBe(true);

    const created = repository.stored().find((ingredient) => ingredient.name === 'Aceite de oliva');
    expect(created).toEqual({ id: expect.any(String), name: 'Aceite de oliva', unitType: 'volume' });
    expect(created?.id).not.toBe('');
    expect(names(catalog)).toEqual(['Aceite de oliva', 'Leche']);
  });

  it('rejects a duplicate name on create and stores nothing', async () => {
    const repository = new InMemoryIngredientRepository([SUGAR]);
    const catalog = await catalogWith(repository);

    await expect(catalog.create('azucar', 'unit')).rejects.toBeInstanceOf(DuplicateIngredientNameError);
    await expect(catalog.create(' AZÚCAR ', 'unit')).rejects.toBeInstanceOf(DuplicateIngredientNameError);

    expect(repository.stored()).toEqual([SUGAR]);
    expect(names(catalog)).toEqual(['Azúcar']);
  });

  it('rejects a duplicate name on update and keeps the stored ingredient', async () => {
    const repository = new InMemoryIngredientRepository([SUGAR, MILK]);
    const catalog = await catalogWith(repository);

    await expect(catalog.update('milk', 'AZUCAR', 'volume')).rejects.toBeInstanceOf(
      DuplicateIngredientNameError,
    );

    expect(repository.stored()).toEqual([SUGAR, MILK]);
    expect(names(catalog)).toEqual(['Azúcar', 'Leche']);
  });

  it('allows updating an ingredient that keeps its own name', async () => {
    const repository = new InMemoryIngredientRepository([SUGAR, MILK]);
    const catalog = await catalogWith(repository);

    await expect(catalog.update('sugar', 'azúcar', 'unit')).resolves.toBe(true);

    expect(repository.stored()).toEqual([{ id: 'sugar', name: 'azúcar', unitType: 'unit' }, MILK]);
    expect(catalog.ingredients()[0]).toEqual({ id: 'sugar', name: 'azúcar', unitType: 'unit' });
  });

  it('rejects an invalid name without calling the repository', async () => {
    const repository = new InMemoryIngredientRepository();
    const catalog = await catalogWith(repository);

    await expect(catalog.create('   ', 'mass')).rejects.toBeInstanceOf(InvalidIngredientNameError);
    await expect(catalog.create('a'.repeat(61), 'mass')).rejects.toBeInstanceOf(
      InvalidIngredientNameError,
    );

    expect(repository.stored()).toEqual([]);
  });

  it('removes an ingredient', async () => {
    const repository = new InMemoryIngredientRepository([SUGAR, MILK]);
    const catalog = await catalogWith(repository);

    await expect(catalog.remove('sugar')).resolves.toBe(true);

    expect(repository.stored()).toEqual([MILK]);
    expect(names(catalog)).toEqual(['Leche']);
  });

  it('surfaces a repository failure as an error message instead of rejecting', async () => {
    const repository = new InMemoryIngredientRepository([SUGAR]);
    const catalog = await catalogWith(repository);
    repository.failure = new Error('disk full');

    await expect(catalog.create('Sal', 'mass')).resolves.toBe(false);
    expect(catalog.error()).toContain('disk full');
    await expect(catalog.update('sugar', 'Panela', 'mass')).resolves.toBe(false);
    expect(catalog.error()).toContain('disk full');
    await expect(catalog.remove('sugar')).resolves.toBe(false);
    expect(catalog.error()).toContain('disk full');
    await expect(catalog.load()).resolves.toBeUndefined();
    expect(catalog.error()).toContain('disk full');

    expect(names(catalog)).toEqual(['Azúcar']);
  });

  it('clears the error after the next successful operation', async () => {
    const repository = new InMemoryIngredientRepository();
    const catalog = await catalogWith(repository);
    repository.failure = new Error('disk full');
    await catalog.create('Sal', 'mass');
    repository.failure = null;

    await catalog.create('Sal', 'mass');

    expect(catalog.error()).toBeNull();
    expect(names(catalog)).toEqual(['Sal']);
  });
});
