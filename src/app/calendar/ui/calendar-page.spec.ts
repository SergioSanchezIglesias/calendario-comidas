import { Location } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { DishCatalog } from '../../dishes/application/dish-catalog';
import { Dish } from '../../dishes/domain/dish';
import { DishRepository } from '../../dishes/domain/dish.repository';
import { InMemoryDishRepository } from '../../dishes/testing/in-memory-dish.repository';
import { IngredientRepository } from '../../ingredients/domain/ingredient.repository';
import { InMemoryIngredientRepository } from '../../ingredients/testing/in-memory-ingredient.repository';
import { Printer } from '../../shared/ui/printer';
import { MealPlanner } from '../application/meal-planner';
import { TODAY } from '../application/today';
import { chipColor } from '../domain/chip-color';
import { PlannedMeal } from '../domain/planned-meal';
import { PlannedMealRepository } from '../domain/planned-meal.repository';
import { InMemoryPlannedMealRepository } from '../testing/in-memory-planned-meal.repository';
import { CalendarPage } from './calendar-page';
import { MealDrop, MonthGrid } from './month-grid';

const dish = (id: string, name: string): Dish => ({
  id,
  name,
  ingredients: [{ ingredientId: 'rice', quantity: 1, unit: 'g' }],
});
const TORTILLA = dish('tortilla', 'Tortilla');
const PAELLA = dish('paella', 'Paella');
const CREMA = dish('crema', 'Crema catalana');
const ACELGAS = dish('acelgas', 'acelgas');

const meal = (id: string, date: string, dishId: string, position = 0): PlannedMeal => ({
  id,
  date,
  dishId,
  position,
});

class PageDriver {
  constructor(
    private readonly harness: RouterTestingHarness,
    readonly meals: InMemoryPlannedMealRepository,
    readonly dishes: InMemoryDishRepository,
    /** Stands in for the system print dialog and counts how often it was opened. */
    readonly printer: { calls: number; print(): void },
  ) {}

  get root(): HTMLElement {
    return this.harness.routeNativeElement as HTMLElement;
  }

  /** Path and query of the current URL. */
  get url(): string {
    return TestBed.inject(Location).path();
  }

  /** Lets pending promises (repository calls, navigations) and their change detection finish. */
  async settle(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve));
    await this.harness.fixture.whenStable();
  }

  async navigate(url: string): Promise<void> {
    await this.harness.navigateByUrl(url);
    await this.settle();
  }

  text(selector: string): string | null {
    return this.root.querySelector(selector)?.textContent?.replace(/\s+/g, ' ').trim() ?? null;
  }

  title(): string | null {
    return this.text('h1');
  }

  async press(accessibleName: string): Promise<void> {
    const button = Array.from(this.root.querySelectorAll('button')).find(
      (candidate) =>
        (candidate.getAttribute('aria-label') ?? candidate.textContent?.trim()) === accessibleName,
    );
    if (!button) throw new Error(`No button "${accessibleName}"`);
    button.click();
    await this.settle();
  }

  days(): HTMLElement[] {
    return Array.from(this.root.querySelectorAll<HTMLElement>('[data-testid="calendar-day"]'));
  }

  /** Names of the chips planned on a day. */
  planned(date: string): string[] {
    const day = this.root.querySelector(`[data-testid="calendar-day"][data-date="${date}"]`);
    if (!day) throw new Error(`No day ${date}`);
    return Array.from(day.querySelectorAll('[data-testid="planned-meal"] .chip__name')).map(
      (name) => name.textContent!.trim(),
    );
  }

  panelChips(): HTMLElement[] {
    return Array.from(this.root.querySelectorAll<HTMLElement>('[data-testid="dish-chip"]'));
  }

  panelNames(): string[] {
    return this.panelChips().map((chip) => chip.textContent!.trim());
  }

  async search(text: string): Promise<void> {
    const input = this.root.querySelector<HTMLInputElement>('input[aria-label="Buscar plato"]')!;
    input.value = text;
    input.dispatchEvent(new Event('input'));
    await this.settle();
  }

  /** What the drag-and-drop wiring reports when something is dropped on a day. */
  async drop(drop: MealDrop): Promise<void> {
    const grid = this.harness.fixture.debugElement.query(By.directive(MonthGrid));
    (grid.componentInstance as MonthGrid).mealDropped.emit(drop);
    await this.settle();
  }
}

async function renderPage(
  options: {
    url?: string;
    dishes?: readonly Dish[];
    meals?: readonly PlannedMeal[];
    today?: string;
  } = {},
): Promise<PageDriver> {
  const meals = new InMemoryPlannedMealRepository(options.meals ?? []);
  const dishes = new InMemoryDishRepository(options.dishes ?? [TORTILLA, PAELLA]);
  const printer = {
    calls: 0,
    print(): void {
      this.calls += 1;
    },
  };
  TestBed.configureTestingModule({
    providers: [
      provideRouter([{ path: 'calendario', component: CalendarPage }]),
      MealPlanner,
      DishCatalog,
      { provide: PlannedMealRepository, useValue: meals },
      { provide: DishRepository, useValue: dishes },
      { provide: IngredientRepository, useValue: new InMemoryIngredientRepository() },
      { provide: TODAY, useValue: () => options.today ?? '2026-12-09' },
      { provide: Printer, useValue: printer },
    ],
  });
  const harness = await RouterTestingHarness.create(options.url ?? '/calendario');
  const page = new PageDriver(harness, meals, dishes, printer);
  await page.settle();
  return page;
}

describe('CalendarPage', () => {
  describe('month in the URL', () => {
    it('shows the current month, with today highlighted, when the URL names none', async () => {
      const page = await renderPage();

      expect(page.title()).toBe('Diciembre 2026');
      expect(page.days()).toHaveLength(31);
      const today = page.root.querySelector('.month-grid__day--today');
      expect(today?.getAttribute('data-date')).toBe('2026-12-09');
      expect(page.url).toBe('/calendario');
    });

    it('shows the month of ?mes=', async () => {
      const page = await renderPage({
        url: '/calendario?mes=2028-02',
        meals: [meal('a', '2028-02-29', 'paella'), meal('b', '2026-12-09', 'tortilla')],
      });

      expect(page.title()).toBe('Febrero 2028');
      expect(page.days()).toHaveLength(29);
      expect(page.planned('2028-02-29')).toEqual(['Paella']);
      expect(page.root.querySelector('.month-grid__day--today')).toBeNull();
    });

    it('falls back to the current month when ?mes= is not a month', async () => {
      for (const value of ['2026-13', 'enero', '2026-1', '', '2026-12-09']) {
        TestBed.resetTestingModule();
        const page = await renderPage({ url: `/calendario?mes=${value}` });

        expect(page.title()).toBe('Diciembre 2026');
      }
    });

    it('follows the URL when it changes, as with the back button', async () => {
      const page = await renderPage({ url: '/calendario?mes=2026-12' });

      await page.navigate('/calendario?mes=2027-03');
      expect(page.title()).toBe('Marzo 2027');

      await page.navigate('/calendario');
      expect(page.title()).toBe('Diciembre 2026');
    });
  });

  describe('navigation buttons', () => {
    it('"Mes anterior" and "Mes siguiente" change the month and write it to the URL', async () => {
      const page = await renderPage({
        meals: [meal('a', '2026-11-30', 'paella'), meal('b', '2027-01-01', 'tortilla')],
      });

      await page.press('Mes anterior');
      expect(page.title()).toBe('Noviembre 2026');
      expect(page.url).toBe('/calendario?mes=2026-11');
      expect(page.planned('2026-11-30')).toEqual(['Paella']);

      await page.press('Mes siguiente');
      await page.press('Mes siguiente');
      expect(page.title()).toBe('Enero 2027');
      expect(page.url).toBe('/calendario?mes=2027-01');
      expect(page.planned('2027-01-01')).toEqual(['Tortilla']);
    });

    it('"Hoy" goes back to the current month', async () => {
      const page = await renderPage({ url: '/calendario?mes=2027-06' });

      await page.press('Hoy');

      expect(page.title()).toBe('Diciembre 2026');
      expect(page.url).toBe('/calendario?mes=2026-12');
      expect(page.root.querySelector('.month-grid__day--today')?.getAttribute('data-date')).toBe(
        '2026-12-09',
      );
    });

    it('reads each month once', async () => {
      const page = await renderPage();

      await page.press('Mes siguiente');

      expect(page.meals.ranges).toEqual([
        ['2026-12-01', '2026-12-31'],
        ['2027-01-01', '2027-01-31'],
      ]);
    });
  });

  describe('print', () => {
    it('"Imprimir" opens the print dialog once, whatever is planned', async () => {
      const page = await renderPage({ dishes: [] });

      expect(page.printer.calls).toBe(0);
      await page.press('Imprimir');

      expect(page.printer.calls).toBe(1);
      expect(page.title()).toBe('Diciembre 2026');
    });
  });

  describe('dish panel', () => {
    it('is titled "Platos", with the hint and one chip per dish sorted by name', async () => {
      const page = await renderPage({ dishes: [TORTILLA, PAELLA, CREMA, ACELGAS] });

      expect(page.text('aside h2')).toBe('Platos');
      expect(page.root.querySelector('aside')?.getAttribute('aria-label')).toBe('Platos');
      expect(page.text('aside p')).toBe('Arrastra un plato a un día del calendario.');
      expect(page.panelNames()).toEqual(['acelgas', 'Crema catalana', 'Paella', 'Tortilla']);
    });

    it('colors each chip by its dish id, like the calendar does', async () => {
      const page = await renderPage({ meals: [meal('a', '2026-12-09', 'paella')] });

      const panelChip = page.panelChips().find((chip) => chip.textContent!.trim() === 'Paella')!;
      const plannedChip = page.root.querySelector('[data-testid="planned-meal"]')!;
      const color = `chip--${chipColor('paella')}`;
      expect(panelChip.classList.contains(color)).toBe(true);
      expect(plannedChip.classList.contains(color)).toBe(true);
    });

    it('filters by the search ignoring case and accents', async () => {
      const page = await renderPage({ dishes: [TORTILLA, PAELLA, CREMA, dish('pure', 'Puré')] });

      await page.search('PURE');
      expect(page.panelNames()).toEqual(['Puré']);

      await page.search('á');
      expect(page.panelNames()).toEqual(['Crema catalana', 'Paella', 'Tortilla']);

      await page.search('  ');
      expect(page.panelNames()).toHaveLength(4);

      await page.search('zzz');
      expect(page.panelNames()).toEqual([]);
      expect(page.text('[data-testid="calendar-no-matches"]')).toBe(
        'Ningún plato coincide con la búsqueda.',
      );
      expect(page.root.querySelector('[data-testid="calendar-no-dishes"]')).toBeNull();
    });

    it('keeps the search lenient with "ñ": "pina" finds "Piña"', async () => {
      const page = await renderPage({ dishes: [PAELLA, dish('pina', 'Piña asada')] });

      await page.search('pina');
      expect(page.panelNames()).toEqual(['Piña asada']);

      await page.search('PIÑA');
      expect(page.panelNames()).toEqual(['Piña asada']);
    });

    it('shows the empty state with a link to /platos when there are no dishes', async () => {
      const page = await renderPage({ dishes: [] });

      const empty = page.root.querySelector('[data-testid="calendar-no-dishes"]');
      expect(empty?.textContent).toContain('Todavía no hay platos.');
      expect(empty?.querySelector('a')?.getAttribute('href')).toBe('/platos');
      expect(page.panelChips()).toEqual([]);
    });
  });

  describe('planning', () => {
    it('plans a dish dropped on a day and keeps its chip in the panel', async () => {
      const page = await renderPage();

      await page.drop({ source: { kind: 'dish', dishId: 'tortilla' }, date: '2026-12-09' });
      await page.drop({ source: { kind: 'dish', dishId: 'paella' }, date: '2026-12-09' });

      expect(page.planned('2026-12-09')).toEqual(['Tortilla', 'Paella']);
      expect(page.panelNames()).toEqual(['Paella', 'Tortilla']);
      expect(page.meals.stored().map(({ date, dishId }) => `${date} ${dishId}`)).toEqual([
        '2026-12-09 tortilla',
        '2026-12-09 paella',
      ]);
    });

    it('does not duplicate a dish dropped again on the same day', async () => {
      const page = await renderPage({ meals: [meal('a', '2026-12-09', 'tortilla')] });

      await page.drop({ source: { kind: 'dish', dishId: 'tortilla' }, date: '2026-12-09' });

      expect(page.planned('2026-12-09')).toEqual(['Tortilla']);
      expect(page.meals.stored()).toHaveLength(1);
    });

    it('moves a planned meal dropped on another day', async () => {
      const page = await renderPage({
        meals: [meal('a', '2026-12-09', 'tortilla'), meal('b', '2026-12-10', 'paella')],
      });

      await page.drop({ source: { kind: 'meal', mealId: 'a' }, date: '2026-12-10' });

      expect(page.planned('2026-12-09')).toEqual([]);
      expect(page.planned('2026-12-10')).toEqual(['Paella', 'Tortilla']);
    });

    it('removes a planned meal with its button', async () => {
      const page = await renderPage({
        meals: [meal('a', '2026-12-09', 'tortilla'), meal('b', '2026-12-09', 'paella', 1)],
      });

      await page.press('Quitar Tortilla del 9 de diciembre');

      expect(page.planned('2026-12-09')).toEqual(['Paella']);
      expect(page.meals.stored().map(({ id }) => id)).toEqual(['b']);
    });

    it('ignores the planned meals whose dish does not exist', async () => {
      const page = await renderPage({
        meals: [meal('a', '2026-12-09', 'deleted'), meal('b', '2026-12-09', 'paella', 1)],
      });

      expect(page.planned('2026-12-09')).toEqual(['Paella']);
    });

    it('shows repository failures', async () => {
      const page = await renderPage();
      page.meals.failure = new Error('disk full');

      await page.drop({ source: { kind: 'dish', dishId: 'tortilla' }, date: '2026-12-09' });

      expect(page.text('[data-testid="calendar-error"]')).toBe(
        'No se pudo planificar el plato: disk full',
      );
      expect(page.planned('2026-12-09')).toEqual([]);
    });
  });
});
