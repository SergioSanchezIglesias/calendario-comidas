import { ComponentFixture, TestBed } from '@angular/core/testing';
import { chipColor } from '../domain/chip-color';
import { monthGrid } from '../domain/month-grid';
import { PlannedMeal } from '../domain/planned-meal';
import { MealDrop, MonthGrid, MonthGridDish } from './month-grid';

const DISHES = new Map<string, MonthGridDish>([
  ['tortilla', { name: 'Tortilla' }],
  ['paella', { name: 'Paella' }],
]);

const meal = (id: string, date: string, dishId: string, position = 0): PlannedMeal => ({
  id,
  date,
  dishId,
  position,
});

function byDate(...meals: PlannedMeal[]): Map<string, PlannedMeal[]> {
  const map = new Map<string, PlannedMeal[]>();
  for (const item of meals) map.set(item.date, [...(map.get(item.date) ?? []), item]);
  return map;
}

class GridDriver {
  readonly removed: string[] = [];
  readonly dropped: MealDrop[] = [];

  constructor(private readonly fixture: ComponentFixture<MonthGrid>) {
    fixture.componentInstance.mealRemoved.subscribe((id) => this.removed.push(id));
    fixture.componentInstance.mealDropped.subscribe((drop) => this.dropped.push(drop));
  }

  get root(): HTMLElement {
    return this.fixture.nativeElement as HTMLElement;
  }

  async set(name: 'weeks' | 'mealsByDate' | 'dishes' | 'today', value: unknown): Promise<void> {
    this.fixture.componentRef.setInput(name, value);
    await this.fixture.whenStable();
  }

  days(): HTMLElement[] {
    return Array.from(this.root.querySelectorAll<HTMLElement>('[data-testid="calendar-day"]'));
  }

  day(date: string): HTMLElement {
    const day = this.root.querySelector<HTMLElement>(
      `[data-testid="calendar-day"][data-date="${date}"]`,
    );
    if (!day) throw new Error(`No day ${date}`);
    return day;
  }

  /** The cells of each week: the day number, or "·" for a blank. */
  layout(): string[] {
    return Array.from(this.root.querySelectorAll('.month-grid__week')).map((week) =>
      Array.from(week.children)
        .map((cell) =>
          cell.getAttribute('data-testid') === 'calendar-day'
            ? cell.querySelector('time')!.textContent!.trim()
            : '·',
        )
        .join(' '),
    );
  }

  chips(scope: HTMLElement = this.root): HTMLElement[] {
    return Array.from(scope.querySelectorAll<HTMLElement>('[data-testid="planned-meal"]'));
  }

  chipNames(date: string): string[] {
    return this.chips(this.day(date)).map((chip) =>
      chip.querySelector('.chip__name')!.textContent!.trim(),
    );
  }
}

async function renderGrid(
  inputs: {
    year?: number;
    month?: number;
    meals?: PlannedMeal[];
    dishes?: ReadonlyMap<string, MonthGridDish>;
    today?: string | null;
  } = {},
): Promise<GridDriver> {
  // No providers at all: the grid depends on nothing but its inputs.
  TestBed.configureTestingModule({ imports: [MonthGrid] });
  const fixture = TestBed.createComponent(MonthGrid);
  fixture.componentRef.setInput('weeks', monthGrid(inputs.year ?? 2026, inputs.month ?? 12));
  fixture.componentRef.setInput('mealsByDate', byDate(...(inputs.meals ?? [])));
  fixture.componentRef.setInput('dishes', inputs.dishes ?? DISHES);
  if (inputs.today !== undefined) fixture.componentRef.setInput('today', inputs.today);
  await fixture.whenStable();
  return new GridDriver(fixture);
}

describe('MonthGrid', () => {
  it('heads the columns with the weekdays, Monday first', async () => {
    const grid = await renderGrid();

    const weekdays = Array.from(grid.root.querySelectorAll('[data-testid="calendar-weekday"]'));
    expect(weekdays.map((weekday) => weekday.textContent?.trim()).join(' ')).toBe(
      'Lun Mar Mié Jue Vie Sáb Dom',
    );
  });

  it('draws only the days of the month, with blanks before and after', async () => {
    const grid = await renderGrid({ year: 2026, month: 12 });

    expect(grid.layout()).toEqual([
      '· 1 2 3 4 5 6',
      '7 8 9 10 11 12 13',
      '14 15 16 17 18 19 20',
      '21 22 23 24 25 26 27',
      '28 29 30 31 · · ·',
    ]);
    expect(grid.days()).toHaveLength(31);
    expect(grid.days()[0].getAttribute('data-date')).toBe('2026-12-01');
    expect(grid.days()[30].getAttribute('data-date')).toBe('2026-12-31');
    expect(grid.root.querySelectorAll('[data-testid="calendar-blank"]')).toHaveLength(4);
  });

  it('draws 28 days without blanks for February 2027 and 29 days for February 2028', async () => {
    const grid = await renderGrid({ year: 2027, month: 2 });

    expect(grid.days()).toHaveLength(28);
    expect(grid.root.querySelectorAll('[data-testid="calendar-blank"]')).toHaveLength(0);

    await grid.set('weeks', monthGrid(2028, 2));

    expect(grid.days()).toHaveLength(29);
    expect(grid.layout()[0]).toBe('· 1 2 3 4 5 6');
  });

  it('marks Saturdays and Sundays as weekend cells', async () => {
    const grid = await renderGrid({ year: 2026, month: 12 });

    const weekend = grid.days().filter((day) => day.classList.contains('month-grid__day--weekend'));
    expect(weekend.map((day) => day.getAttribute('data-date'))).toEqual([
      '2026-12-05',
      '2026-12-06',
      '2026-12-12',
      '2026-12-13',
      '2026-12-19',
      '2026-12-20',
      '2026-12-26',
      '2026-12-27',
    ]);
  });

  it('highlights today, and nothing when today is in another month', async () => {
    const grid = await renderGrid({ today: '2026-12-09' });

    const highlighted = (): (string | null)[] =>
      grid
        .days()
        .filter((day) => day.classList.contains('month-grid__day--today'))
        .map((day) => day.getAttribute('data-date'));
    expect(highlighted()).toEqual(['2026-12-09']);
    expect(grid.day('2026-12-09').getAttribute('aria-current')).toBe('date');
    expect(grid.day('2026-12-10').hasAttribute('aria-current')).toBe(false);

    await grid.set('today', '2027-01-09');

    expect(highlighted()).toEqual([]);
  });

  it('draws the meals of each day as chips, in the given order, with the dish name and color', async () => {
    const grid = await renderGrid({
      meals: [
        meal('a', '2026-12-09', 'paella', 0),
        meal('b', '2026-12-09', 'tortilla', 1),
        meal('c', '2026-12-24', 'tortilla', 0),
      ],
    });

    expect(grid.chipNames('2026-12-09')).toEqual(['Paella', 'Tortilla']);
    expect(grid.chipNames('2026-12-24')).toEqual(['Tortilla']);
    expect(grid.chips()).toHaveLength(3);
    const [paella, tortilla] = grid.chips(grid.day('2026-12-09'));
    expect(paella.classList.contains(`chip--${chipColor('paella')}`)).toBe(true);
    expect(tortilla.classList.contains(`chip--${chipColor('tortilla')}`)).toBe(true);
    expect(paella.getAttribute('data-meal-id')).toBe('a');
  });

  it('ignores the meals whose dish does not exist', async () => {
    const grid = await renderGrid({
      meals: [meal('a', '2026-12-09', 'deleted', 0), meal('b', '2026-12-09', 'paella', 1)],
    });

    expect(grid.chipNames('2026-12-09')).toEqual(['Paella']);
  });

  it('shows the current name of a dish', async () => {
    const grid = await renderGrid({ meals: [meal('a', '2026-12-09', 'tortilla')] });

    await grid.set('dishes', new Map([['tortilla', { name: 'Tortilla de patatas' }]]));

    expect(grid.chipNames('2026-12-09')).toEqual(['Tortilla de patatas']);
  });

  it('names the remove button after the dish and the day, and emits the meal id', async () => {
    const grid = await renderGrid({
      meals: [meal('a', '2026-12-09', 'tortilla'), meal('b', '2026-12-31', 'paella')],
    });

    const button = (date: string): HTMLButtonElement => grid.day(date).querySelector('button')!;
    expect(button('2026-12-09').getAttribute('aria-label')).toBe(
      'Quitar Tortilla del 9 de diciembre',
    );
    expect(button('2026-12-31').getAttribute('aria-label')).toBe(
      'Quitar Paella del 31 de diciembre',
    );

    button('2026-12-09').click();

    expect(grid.removed).toEqual(['a']);
    // Removing is the container's decision: the grid keeps drawing what it is given.
    expect(grid.chips()).toHaveLength(2);
  });

  it('renders without any drag-and-drop wiring and never reports a drop on its own', async () => {
    const grid = await renderGrid({ meals: [meal('a', '2026-12-09', 'tortilla')] });

    expect(grid.root.querySelector('[class*="cdk-"]')).toBeNull();
    expect(grid.dropped).toEqual([]);
  });
});
