import { PlannedMeal } from '../../calendar/domain/planned-meal';
import { Dish, DishIngredient } from '../../dishes/domain/dish';
import { Ingredient } from '../../ingredients/domain/ingredient';
import { aggregateShoppingList, formatSources } from './aggregate';
import { toThousandths } from './units';

const INGREDIENTS: Ingredient[] = [
  { id: 'rice', name: 'Arroz', unitType: 'mass' },
  { id: 'oil', name: 'aceite', unitType: 'volume' },
  { id: 'egg', name: 'Huevo', unitType: 'unit' },
  { id: 'sugar', name: 'Azúcar', unitType: 'mass' },
];

const dish = (id: string, name: string, ...ingredients: DishIngredient[]): Dish => ({
  id,
  name,
  ingredients,
});
const line = (ingredientId: string, quantity: number, unit: DishIngredient['unit']) => ({
  ingredientId,
  quantity,
  unit,
});

let nextMeal = 0;
const meal = (date: string, dishId: string): PlannedMeal => ({
  id: `meal-${nextMeal++}`,
  date,
  dishId,
  position: 0,
});

describe('aggregateShoppingList', () => {
  it('adds every line of a dish once per planned day', () => {
    const tortilla = dish('tortilla', 'Tortilla', line('egg', 4, 'ud'), line('oil', 50, 'ml'));
    const lines = aggregateShoppingList(
      [
        meal('2026-12-07', 'tortilla'),
        meal('2026-12-08', 'tortilla'),
        meal('2026-12-09', 'tortilla'),
      ],
      [tortilla],
      INGREDIENTS,
    );

    expect(lines.map((item) => [item.name, item.thousandths])).toEqual([
      ['aceite', toThousandths(150, 'ml')],
      ['Huevo', toThousandths(12, 'ud')],
    ]);
  });

  it('sums an ingredient shared by several dishes, converting to the base unit', () => {
    const paella = dish('paella', 'Paella', line('rice', 1, 'kg'));
    const arroz = dish('arroz', 'Arroz blanco', line('rice', 200, 'g'));
    const [rice] = aggregateShoppingList(
      [meal('2026-12-07', 'paella'), meal('2026-12-08', 'arroz')],
      [paella, arroz],
      INGREDIENTS,
    );

    expect(rice).toEqual({
      ingredientId: 'rice',
      name: 'Arroz',
      unitType: 'mass',
      thousandths: toThousandths(1.2, 'kg'),
      sources: [
        { dishName: 'Arroz blanco', count: 1 },
        { dishName: 'Paella', count: 1 },
      ],
    });
  });

  it('sums 50 g and 100 g of sugar to 150 g', () => {
    const flan = dish('flan', 'Flan', line('sugar', 50, 'g'));
    const tarta = dish('tarta', 'Tarta', line('sugar', 100, 'g'));
    const [sugar] = aggregateShoppingList(
      [meal('2026-12-07', 'flan'), meal('2026-12-07', 'tarta')],
      [flan, tarta],
      INGREDIENTS,
    );
    expect(sugar.thousandths).toBe(toThousandths(150, 'g'));
  });

  it('sums 0,1 kg and 0,2 kg to exactly 0,3 kg', () => {
    const a = dish('a', 'A', line('rice', 0.1, 'kg'));
    const b = dish('b', 'B', line('rice', 0.2, 'kg'));
    const [rice] = aggregateShoppingList(
      [meal('2026-12-07', 'a'), meal('2026-12-07', 'b')],
      [a, b],
      INGREDIENTS,
    );
    expect(rice.thousandths).toBe(300_000);
    expect(rice.thousandths).toBe(toThousandths(0.3, 'kg'));
  });

  it('ignores meals whose dish no longer exists', () => {
    const paella = dish('paella', 'Paella', line('rice', 300, 'g'));
    const lines = aggregateShoppingList(
      [meal('2026-12-07', 'paella'), meal('2026-12-08', 'deleted')],
      [paella],
      INGREDIENTS,
    );
    expect(lines.map((item) => [item.name, item.thousandths, item.sources])).toEqual([
      ['Arroz', toThousandths(300, 'g'), [{ dishName: 'Paella', count: 1 }]],
    ]);
  });

  it('lists the dishes a line comes from with their count, sorted by name', () => {
    const tortilla = dish('tortilla', 'Tortilla de patatas', line('egg', 4, 'ud'));
    const ensalada = dish('ensalada', 'Ensalada mediterránea', line('egg', 1, 'ud'));
    const [egg] = aggregateShoppingList(
      [
        meal('2026-12-07', 'tortilla'),
        meal('2026-12-08', 'ensalada'),
        meal('2026-12-09', 'tortilla'),
      ],
      [tortilla, ensalada],
      INGREDIENTS,
    );

    expect(egg.sources).toEqual([
      { dishName: 'Ensalada mediterránea', count: 1 },
      { dishName: 'Tortilla de patatas', count: 2 },
    ]);
    expect(formatSources(egg.sources)).toBe('Ensalada mediterránea · Tortilla de patatas ×2');
  });

  it('sorts the lines by ingredient name, ignoring case and accents', () => {
    const todo = dish(
      'todo',
      'Todo',
      line('egg', 1, 'ud'),
      line('sugar', 1, 'g'),
      line('rice', 1, 'g'),
      line('oil', 1, 'ml'),
    );
    const lines = aggregateShoppingList([meal('2026-12-07', 'todo')], [todo], INGREDIENTS);
    expect(lines.map((item) => item.name)).toEqual(['aceite', 'Arroz', 'Azúcar', 'Huevo']);
  });

  it('is empty without planned meals', () => {
    expect(aggregateShoppingList([], [dish('a', 'A', line('rice', 1, 'g'))], INGREDIENTS)).toEqual(
      [],
    );
  });
});
