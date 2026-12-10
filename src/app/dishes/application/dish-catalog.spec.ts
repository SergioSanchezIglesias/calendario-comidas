import { TestBed } from '@angular/core/testing';
import { Ingredient } from '../../ingredients/domain/ingredient';
import { IngredientRepository } from '../../ingredients/domain/ingredient.repository';
import { InMemoryIngredientRepository } from '../../ingredients/testing/in-memory-ingredient.repository';
import { Dish, DishIngredient } from '../domain/dish';
import {
  DuplicateDishNameError,
  InvalidDishIngredientsError,
  InvalidDishNameError,
} from '../domain/dish-errors';
import { InMemoryDishRepository } from '../testing/in-memory-dish.repository';
import { DishRepository } from '../domain/dish.repository';
import { DishCatalog } from './dish-catalog';

const RICE: Ingredient = { id: 'rice', name: 'Arroz', unitType: 'mass' };
const MILK: Ingredient = { id: 'milk', name: 'Leche', unitType: 'volume' };
const EGG: Ingredient = { id: 'egg', name: 'Huevo', unitType: 'unit' };

const RICE_200_G: DishIngredient = { ingredientId: 'rice', quantity: 200, unit: 'g' };
const PAELLA: Dish = { id: 'paella', name: 'Paella', ingredients: [RICE_200_G] };
const FLAN: Dish = {
  id: 'flan',
  name: 'Flan',
  ingredients: [
    { ingredientId: 'milk', quantity: 0.5, unit: 'l' },
    { ingredientId: 'egg', quantity: 3, unit: 'ud' },
  ],
};

async function catalogWith(
  repository: DishRepository,
  ingredients = new InMemoryIngredientRepository([RICE, MILK, EGG]),
): Promise<DishCatalog> {
  TestBed.configureTestingModule({
    providers: [
      DishCatalog,
      { provide: DishRepository, useValue: repository },
      { provide: IngredientRepository, useValue: ingredients },
    ],
  });
  const catalog = TestBed.inject(DishCatalog);
  await catalog.load();
  return catalog;
}

function names(catalog: DishCatalog): string[] {
  return catalog.dishes().map((dish) => dish.name);
}

async function problemOf(attempt: Promise<unknown>): Promise<string> {
  const error = await attempt.then(
    () => null,
    (cause: unknown) => cause,
  );
  expect(error).toBeInstanceOf(InvalidDishIngredientsError);
  return (error as InvalidDishIngredientsError).problem;
}

describe('DishCatalog', () => {
  it('lists the stored dishes sorted alphabetically in Spanish, ignoring case and accents', async () => {
    const repository = new InMemoryDishRepository([
      { ...PAELLA, id: '1', name: 'Zarzuela' },
      { ...PAELLA, id: '2', name: 'arroz con leche' },
      { ...PAELLA, id: '3', name: 'Ñoquis' },
      { ...PAELLA, id: '4', name: 'Ácido de limón' },
      { ...PAELLA, id: '5', name: 'Natillas' },
      { ...PAELLA, id: '6', name: 'Olla' },
    ]);

    const catalog = await catalogWith(repository);

    expect(names(catalog)).toEqual([
      'Ácido de limón',
      'arroz con leche',
      'Natillas',
      'Ñoquis',
      'Olla',
      'Zarzuela',
    ]);
    expect(catalog.error()).toBeNull();
  });

  it('creates a dish with a generated id, the normalized name and its lines', async () => {
    const repository = new InMemoryDishRepository([PAELLA]);
    const catalog = await catalogWith(repository);

    await expect(catalog.create('  Flan   de huevo ', FLAN.ingredients)).resolves.toBe(true);

    const created = repository.stored().find((dish) => dish.name === 'Flan de huevo');
    expect(created).toEqual({
      id: expect.any(String),
      name: 'Flan de huevo',
      ingredients: FLAN.ingredients,
    });
    expect(created?.id).not.toBe('');
    expect(names(catalog)).toEqual(['Flan de huevo', 'Paella']);
  });

  it('rejects a duplicate name on create and stores nothing', async () => {
    const repository = new InMemoryDishRepository([PAELLA]);
    const catalog = await catalogWith(repository);

    await expect(catalog.create(' PAÉLLA ', [RICE_200_G])).rejects.toBeInstanceOf(
      DuplicateDishNameError,
    );

    expect(repository.stored()).toEqual([PAELLA]);
    expect(names(catalog)).toEqual(['Paella']);
  });

  it('treats "ñ" and "n" as different letters, so "Pina" can be created next to "Piña"', async () => {
    const pineapple: Dish = { id: 'pineapple', name: 'Piña', ingredients: [RICE_200_G] };
    const repository = new InMemoryDishRepository([pineapple]);
    const catalog = await catalogWith(repository);

    await expect(catalog.create('Pina', [RICE_200_G])).resolves.toBe(true);

    expect(names(catalog)).toEqual(['Pina', 'Piña']);
    expect(repository.stored().map((dish) => dish.name).sort()).toEqual(['Pina', 'Piña']);
  });

  it('still rejects "PIÑA" as a duplicate of "Piña" and stores nothing', async () => {
    const pineapple: Dish = { id: 'pineapple', name: 'Piña', ingredients: [RICE_200_G] };
    const repository = new InMemoryDishRepository([pineapple]);
    const catalog = await catalogWith(repository);

    await expect(catalog.create('PIÑA', [RICE_200_G])).rejects.toBeInstanceOf(DuplicateDishNameError);

    expect(repository.stored()).toEqual([pineapple]);
    expect(names(catalog)).toEqual(['Piña']);
  });

  it('rejects a duplicate name on update and keeps the stored dish', async () => {
    const repository = new InMemoryDishRepository([PAELLA, FLAN]);
    const catalog = await catalogWith(repository);

    await expect(catalog.update('flan', 'paella', FLAN.ingredients)).rejects.toBeInstanceOf(
      DuplicateDishNameError,
    );

    expect(repository.stored()).toEqual([PAELLA, FLAN]);
  });

  it('allows updating a dish that keeps its own name, replacing its lines', async () => {
    const repository = new InMemoryDishRepository([PAELLA, FLAN]);
    const catalog = await catalogWith(repository);
    const lines: DishIngredient[] = [{ ingredientId: 'rice', quantity: 0.25, unit: 'kg' }];

    await expect(catalog.update('paella', 'PAELLA', lines)).resolves.toBe(true);

    expect(repository.stored()).toEqual([{ id: 'paella', name: 'PAELLA', ingredients: lines }, FLAN]);
    expect(catalog.dishes()[1]).toEqual({ id: 'paella', name: 'PAELLA', ingredients: lines });
  });

  it('rejects an empty or too long name without storing', async () => {
    const repository = new InMemoryDishRepository();
    const catalog = await catalogWith(repository);

    await expect(catalog.create('   ', [RICE_200_G])).rejects.toBeInstanceOf(InvalidDishNameError);
    await expect(catalog.create('a'.repeat(81), [RICE_200_G])).rejects.toBeInstanceOf(
      InvalidDishNameError,
    );
    await expect(catalog.create('a'.repeat(80), [RICE_200_G])).resolves.toBe(true);

    expect(repository.stored()).toHaveLength(1);
  });

  it('requires at least one ingredient', async () => {
    const repository = new InMemoryDishRepository([PAELLA]);
    const catalog = await catalogWith(repository);

    expect(await problemOf(catalog.create('Nada', []))).toBe('empty');
    expect(await problemOf(catalog.update('paella', 'Paella', []))).toBe('empty');

    expect(repository.stored()).toEqual([PAELLA]);
  });

  it('allows only one line per ingredient', async () => {
    const repository = new InMemoryDishRepository();
    const catalog = await catalogWith(repository);

    const twice = [RICE_200_G, { ingredientId: 'rice', quantity: 1, unit: 'kg' } as const];
    expect(await problemOf(catalog.create('Arroz doble', twice))).toBe('duplicate-ingredient');

    expect(repository.stored()).toEqual([]);
  });

  it('requires the unit of each line to belong to the unit type of its ingredient', async () => {
    const repository = new InMemoryDishRepository([PAELLA]);
    const catalog = await catalogWith(repository);

    expect(
      await problemOf(catalog.create('Raro', [{ ingredientId: 'rice', quantity: 1, unit: 'l' }])),
    ).toBe('unit-mismatch');
    expect(
      await problemOf(
        catalog.update('paella', 'Paella', [{ ingredientId: 'egg', quantity: 1, unit: 'g' }]),
      ),
    ).toBe('unit-mismatch');

    expect(repository.stored()).toEqual([PAELLA]);
  });

  it('rejects lines with an unknown ingredient or an invalid quantity', async () => {
    const repository = new InMemoryDishRepository();
    const catalog = await catalogWith(repository);

    expect(
      await problemOf(catalog.create('Fantasma', [{ ingredientId: 'ghost', quantity: 1, unit: 'g' }])),
    ).toBe('unknown-ingredient');
    for (const quantity of [0, -1, 0.0001, 100001]) {
      expect(
        await problemOf(catalog.create('Mal', [{ ingredientId: 'rice', quantity, unit: 'g' }])),
      ).toBe('invalid-quantity');
    }

    expect(repository.stored()).toEqual([]);
  });

  it('removes a dish', async () => {
    const repository = new InMemoryDishRepository([PAELLA, FLAN]);
    const catalog = await catalogWith(repository);

    await expect(catalog.remove('paella')).resolves.toBe(true);

    expect(repository.stored()).toEqual([FLAN]);
    expect(names(catalog)).toEqual(['Flan']);
  });

  it('surfaces a repository failure as an error message instead of rejecting', async () => {
    const repository = new InMemoryDishRepository([PAELLA]);
    const catalog = await catalogWith(repository);
    repository.failure = new Error('disk full');

    await expect(catalog.create('Flan', FLAN.ingredients)).resolves.toBe(false);
    expect(catalog.error()).toBe('No se pudo guardar el plato: disk full');
    await expect(catalog.update('paella', 'Paella', [RICE_200_G])).resolves.toBe(false);
    expect(catalog.error()).toBe('No se pudo guardar el plato: disk full');
    await expect(catalog.remove('paella')).resolves.toBe(false);
    expect(catalog.error()).toBe('No se pudo eliminar el plato: disk full');
    await expect(catalog.load()).resolves.toBeUndefined();
    expect(catalog.error()).toBe('No se pudieron cargar los platos: disk full');

    expect(names(catalog)).toEqual(['Paella']);

    repository.failure = null;
    await expect(catalog.create('Flan', FLAN.ingredients)).resolves.toBe(true);
    expect(catalog.error()).toBeNull();
  });

  it('surfaces a failure reading the ingredients while saving', async () => {
    const ingredients = new InMemoryIngredientRepository([RICE]);
    const repository = new InMemoryDishRepository();
    const catalog = await catalogWith(repository, ingredients);
    ingredients.failure = new Error('locked');

    await expect(catalog.create('Paella', [RICE_200_G])).resolves.toBe(false);

    expect(catalog.error()).toBe('No se pudo guardar el plato: locked');
    expect(repository.stored()).toEqual([]);
  });
});
