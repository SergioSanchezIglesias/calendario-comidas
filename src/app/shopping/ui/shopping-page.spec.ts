import { Location } from '@angular/common';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { TODAY } from '../../calendar/application/today';
import { PlannedMeal } from '../../calendar/domain/planned-meal';
import { PlannedMealRepository } from '../../calendar/domain/planned-meal.repository';
import { InMemoryPlannedMealRepository } from '../../calendar/testing/in-memory-planned-meal.repository';
import { Dish } from '../../dishes/domain/dish';
import { DishRepository } from '../../dishes/domain/dish.repository';
import { InMemoryDishRepository } from '../../dishes/testing/in-memory-dish.repository';
import { Ingredient } from '../../ingredients/domain/ingredient';
import { IngredientRepository } from '../../ingredients/domain/ingredient.repository';
import { InMemoryIngredientRepository } from '../../ingredients/testing/in-memory-ingredient.repository';
import { Printer } from '../../shared/ui/printer';
import { ShoppingPage } from './shopping-page';

const INGREDIENTS: Ingredient[] = [
  { id: 'rice', name: 'Arroz', unitType: 'mass' },
  { id: 'egg', name: 'Huevo', unitType: 'unit' },
  { id: 'milk', name: 'Leche', unitType: 'volume' },
];
const DISHES: Dish[] = [
  {
    id: 'paella',
    name: 'Paella',
    ingredients: [{ ingredientId: 'rice', quantity: 1, unit: 'kg' }],
  },
  {
    id: 'arroz',
    name: 'Arroz con huevo',
    ingredients: [
      { ingredientId: 'rice', quantity: 200, unit: 'g' },
      { ingredientId: 'egg', quantity: 2, unit: 'ud' },
    ],
  },
  { id: 'flan', name: 'Flan', ingredients: [{ ingredientId: 'milk', quantity: 500, unit: 'ml' }] },
];
const meal = (id: string, date: string, dishId: string): PlannedMeal => ({
  id,
  date,
  dishId,
  position: 0,
});
/** This week (2026-12-07 … 13): Arroz 1,2 kg, Huevo 4 ud. Next week: Leche 500 ml. */
const MEALS: PlannedMeal[] = [
  meal('m1', '2026-12-07', 'paella'),
  meal('m2', '2026-12-08', 'arroz'),
  meal('m3', '2026-12-10', 'arroz'),
  meal('m4', '2026-12-15', 'flan'),
];

@Component({ template: '<h1>Otra página</h1>' })
class OtherPage {}

class PageDriver {
  constructor(
    private readonly harness: RouterTestingHarness,
    readonly meals: InMemoryPlannedMealRepository,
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

  text(selector: string, within: Element = this.root): string | null {
    return within.querySelector(selector)?.textContent?.replace(/\s+/g, ' ').trim() ?? null;
  }

  testId(id: string, within: Element = this.root): string | null {
    return this.text(`[data-testid="${id}"]`, within);
  }

  labelled<T extends HTMLElement>(name: string): T {
    const found = this.root.querySelector<T>(`[aria-label="${name}"]`);
    if (!found) throw new Error(`Nothing is labelled "${name}"`);
    return found;
  }

  /** The control inside the `<label>` with that text. */
  field(label: string): HTMLInputElement {
    const found = Array.from(this.root.querySelectorAll('label')).find((candidate) =>
      candidate.textContent?.trim().startsWith(label),
    );
    return found!.querySelector('input')!;
  }

  button(name: string): HTMLButtonElement | undefined {
    return Array.from(this.root.querySelectorAll('button')).find(
      (candidate) =>
        (candidate.getAttribute('aria-label') ?? candidate.textContent?.trim()) === name,
    );
  }

  async press(name: string): Promise<void> {
    const button = this.button(name);
    if (!button) throw new Error(`There is no button "${name}"`);
    button.click();
    await this.settle();
  }

  async type(control: HTMLInputElement, value: string): Promise<void> {
    control.value = value;
    control.dispatchEvent(new Event('input', { bubbles: true }));
    await this.settle();
  }

  async toggle(name: string): Promise<void> {
    this.labelled<HTMLInputElement>(name).click();
    await this.settle();
  }

  async choose(name: string, value: string): Promise<void> {
    const select = this.labelled<HTMLSelectElement>(name);
    select.value = value;
    select.dispatchEvent(new Event('change', { bubbles: true }));
    await this.settle();
  }

  lines(): HTMLElement[] {
    return Array.from(this.root.querySelectorAll<HTMLElement>('[data-testid="shopping-line"]'));
  }

  line(name: string): HTMLElement {
    return this.lines().find((line) => this.text('.shopping__name', line) === name)!;
  }

  /** Rows of the block that is printed, as text: "Arroz — 1,2 kg". */
  printed(): string[] {
    return Array.from(this.root.querySelectorAll('[data-testid="shopping-print-line"]')).map(
      (row) => row.textContent?.replace(/\s+/g, ' ').trim() ?? '',
    );
  }

  alerts(): string[] {
    return Array.from(this.root.querySelectorAll('[role="alert"]')).map(
      (alert) => alert.textContent?.trim() ?? '',
    );
  }
}

async function render(
  url = '/lista-compra',
  { meals = MEALS, today = '2026-12-09' }: { meals?: PlannedMeal[]; today?: string } = {},
): Promise<PageDriver> {
  const mealRepository = new InMemoryPlannedMealRepository(meals);
  const printer = {
    calls: 0,
    print(): void {
      this.calls += 1;
    },
  };
  TestBed.configureTestingModule({
    providers: [
      provideRouter([
        { path: 'lista-compra', component: ShoppingPage },
        { path: 'calendario', component: OtherPage },
      ]),
      { provide: PlannedMealRepository, useValue: mealRepository },
      { provide: DishRepository, useValue: new InMemoryDishRepository(DISHES) },
      { provide: IngredientRepository, useValue: new InMemoryIngredientRepository(INGREDIENTS) },
      { provide: TODAY, useValue: () => today },
      { provide: Printer, useValue: printer },
    ],
  });
  const driver = new PageDriver(await RouterTestingHarness.create(), mealRepository, printer);
  await driver.navigate(url);
  return driver;
}

/** Replaces `navigator.clipboard` for one test; `null` leaves the browser without clipboard. */
function stubClipboard(writeText: ((text: string) => Promise<void>) | null): void {
  const original = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: writeText ? { writeText } : undefined,
  });
  restoreClipboard = () => {
    if (original) Object.defineProperty(navigator, 'clipboard', original);
    else delete (navigator as { clipboard?: unknown }).clipboard;
  };
}
let restoreClipboard: (() => void) | null = null;

describe('ShoppingPage', () => {
  afterEach(() => {
    restoreClipboard?.();
    restoreClipboard = null;
  });

  describe('range', () => {
    it('shows this week by default, without touching the URL', async () => {
      const page = await render();

      expect(page.text('h1')).toBe('Lista de la compra');
      expect(page.testId('shopping-range-title')).toBe('Del 7 dic 2026 al 13 dic 2026');
      expect(page.field('Desde').value).toBe('2026-12-07');
      expect(page.field('Hasta').value).toBe('2026-12-13');
      expect(page.field('Desde').type).toBe('date');
      expect(page.url).toBe('/lista-compra');
      expect(page.meals.ranges).toEqual([['2026-12-07', '2026-12-13']]);
    });

    it('reads the range of the URL', async () => {
      const page = await render('/lista-compra?desde=2026-12-14&hasta=2026-12-20');

      expect(page.testId('shopping-range-title')).toBe('Del 14 dic 2026 al 20 dic 2026');
      expect(page.lines().map((line) => page.text('.shopping__name', line))).toEqual(['Leche']);
    });

    it('falls back to this week when the URL values are missing or invalid', async () => {
      const page = await render('/lista-compra?desde=2026-02-30&hasta=2026-12-20');
      expect(page.testId('shopping-range-title')).toBe('Del 7 dic 2026 al 13 dic 2026');

      await page.navigate('/lista-compra?desde=2026-12-14');
      expect(page.testId('shopping-range-title')).toBe('Del 7 dic 2026 al 13 dic 2026');
    });

    it('has the three presets, which write the range to the URL and change the list', async () => {
      const page = await render();
      expect(
        Array.from(page.root.querySelectorAll('.shopping__presets button')).map((button) =>
          button.textContent?.trim(),
        ),
      ).toEqual(['Esta semana', 'Semana que viene', 'Este mes']);

      await page.press('Semana que viene');
      expect(page.url).toBe('/lista-compra?desde=2026-12-14&hasta=2026-12-20');
      expect(page.lines().map((line) => page.text('.shopping__name', line))).toEqual(['Leche']);

      await page.press('Este mes');
      expect(page.url).toBe('/lista-compra?desde=2026-12-01&hasta=2026-12-31');
      expect(page.lines().map((line) => page.text('.shopping__name', line))).toEqual([
        'Arroz',
        'Huevo',
        'Leche',
      ]);

      await page.press('Esta semana');
      expect(page.url).toBe('/lista-compra?desde=2026-12-07&hasta=2026-12-13');
    });

    it('crosses the year boundary with "Esta semana"', async () => {
      const page = await render('/lista-compra', { today: '2026-12-30' });
      expect(page.testId('shopping-range-title')).toBe('Del 28 dic 2026 al 3 ene 2027');
    });

    it('writes a date typed in "Desde" or "Hasta" to the URL', async () => {
      const page = await render();

      await page.type(page.field('Desde'), '2026-12-01');
      expect(page.url).toBe('/lista-compra?desde=2026-12-01&hasta=2026-12-13');

      await page.type(page.field('Hasta'), '2026-12-20');
      expect(page.url).toBe('/lista-compra?desde=2026-12-01&hasta=2026-12-20');
      expect(page.testId('shopping-range-title')).toBe('Del 1 dic 2026 al 20 dic 2026');
    });

    it('shows an alert and no list when "Desde" is after "Hasta"', async () => {
      const page = await render();
      await page.type(page.field('Desde'), '2026-12-14');

      expect(page.url).toBe('/lista-compra?desde=2026-12-14&hasta=2026-12-13');
      expect(page.alerts()).toEqual(['La fecha «Desde» no puede ser posterior a «Hasta».']);
      expect(page.lines()).toEqual([]);
      expect(page.testId('shopping-empty')).toBeNull();
      expect(page.testId('shopping-counter')).toBeNull();
      expect(page.button('Copiar lista')).toBeUndefined();
      expect(page.testId('shopping-range-title')).toBeNull();
      // Nothing was read for the impossible range.
      expect(page.meals.ranges).toEqual([['2026-12-07', '2026-12-13']]);

      await page.type(page.field('Hasta'), '2026-12-20');
      expect(page.alerts()).toEqual([]);
      expect(page.lines().length).toBe(1);
    });
  });

  describe('list', () => {
    it('shows one line per ingredient with its total, where it comes from and its controls', async () => {
      const page = await render();

      expect(
        page
          .lines()
          .map((line) => [
            page.text('.shopping__name', line),
            page.testId('shopping-total', line),
            page.testId('shopping-sources', line),
          ]),
      ).toEqual([
        ['Arroz', '1,4 kg', 'Arroz con huevo ×2 · Paella'],
        ['Huevo', '4 ud.', 'Arroz con huevo ×2'],
      ]);

      const quantity = page.labelled<HTMLInputElement>('Cantidad de Arroz');
      expect(quantity.value).toBe('1,4');
      expect(quantity.getAttribute('inputmode')).toBe('decimal');
      const unit = page.labelled<HTMLSelectElement>('Unidad de Arroz');
      expect(unit.value).toBe('kg');
      expect(Array.from(unit.options).map((option) => option.textContent?.trim())).toEqual([
        'g',
        'kg',
      ]);
      expect(
        Array.from(page.labelled<HTMLSelectElement>('Unidad de Huevo').options).map((option) =>
          option.textContent?.trim(),
        ),
      ).toEqual(['ud.']);
      expect(page.labelled<HTMLInputElement>('Me falta Arroz').checked).toBe(true);
      expect(page.button('Restablecer Arroz')).toBeUndefined();
    });

    it('shows the empty state with a link to the month of "Desde"', async () => {
      const page = await render('/lista-compra?desde=2027-01-04&hasta=2027-01-10');

      expect(page.testId('shopping-empty')).toBe(
        'No hay platos planificados en estas fechas. Ir al calendario',
      );
      const link = page.root.querySelector<HTMLAnchorElement>('[data-testid="shopping-empty"] a')!;
      expect(link.getAttribute('href')).toBe('/calendario?mes=2027-01');
      expect(page.lines()).toEqual([]);
      expect(page.button('Copiar lista')).toBeUndefined();
    });

    it('counts the checked lines and mutes the unchecked ones, keeping their values', async () => {
      const page = await render();
      expect(page.testId('shopping-counter')).toBe('2 de 2 ingredientes marcados');

      await page.type(page.labelled('Cantidad de Arroz'), '0,5');
      await page.toggle('Me falta Arroz');

      expect(page.testId('shopping-counter')).toBe('1 de 2 ingredientes marcados');
      expect(page.line('Arroz').classList.contains('shopping__line--muted')).toBe(true);
      expect(page.line('Huevo').classList.contains('shopping__line--muted')).toBe(false);
      expect(page.labelled<HTMLInputElement>('Cantidad de Arroz').value).toBe('0,5');

      await page.toggle('Me falta Arroz');
      expect(page.testId('shopping-counter')).toBe('2 de 2 ingredientes marcados');
      expect(page.line('Arroz').classList.contains('shopping__line--muted')).toBe(false);
    });

    it('checks and unchecks everything', async () => {
      const page = await render();

      await page.press('Desmarcar todo');
      expect(page.testId('shopping-counter')).toBe('0 de 2 ingredientes marcados');
      expect(page.button('Copiar lista')!.disabled).toBe(true);

      await page.press('Marcar todo');
      expect(page.testId('shopping-counter')).toBe('2 de 2 ingredientes marcados');
      expect(page.button('Copiar lista')!.disabled).toBe(false);
    });

    it('offers "Restablecer" on an edited line and restores the computed total', async () => {
      const page = await render();

      await page.type(page.labelled('Cantidad de Arroz'), '300');
      await page.choose('Unidad de Arroz', 'g');
      expect(page.testId('shopping-total', page.line('Arroz'))).toBe('1,4 kg');
      expect(page.button('Restablecer Arroz')!.textContent?.trim()).toBe('Restablecer');
      expect(page.button('Restablecer Huevo')).toBeUndefined();

      await page.press('Restablecer Arroz');
      expect(page.labelled<HTMLInputElement>('Cantidad de Arroz').value).toBe('1,4');
      expect(page.labelled<HTMLSelectElement>('Unidad de Arroz').value).toBe('kg');
      expect(page.button('Restablecer Arroz')).toBeUndefined();
    });

    it('validates an edited quantity with the messages of the dishes and blocks the copy', async () => {
      const page = await render();

      await page.type(page.labelled('Cantidad de Arroz'), '');
      expect(page.alerts()).toEqual(['La cantidad es obligatoria.']);
      expect(page.button('Copiar lista')!.disabled).toBe(true);

      await page.type(page.labelled('Cantidad de Arroz'), '0');
      expect(page.alerts()).toEqual([
        'Cantidad no válida: usa un número mayor que 0 con hasta 3 decimales.',
      ]);
      expect(page.button('Copiar lista')!.disabled).toBe(true);

      await page.type(page.labelled('Cantidad de Arroz'), '2');
      expect(page.alerts()).toEqual([]);
      expect(page.button('Copiar lista')!.disabled).toBe(false);
    });
  });

  describe('state lifetime', () => {
    it('keeps marks and edits after leaving the page and coming back to the same range', async () => {
      const page = await render();
      await page.toggle('Me falta Huevo');
      await page.type(page.labelled('Cantidad de Arroz'), '2');

      await page.navigate('/calendario');
      await page.navigate('/lista-compra');

      expect(page.labelled<HTMLInputElement>('Me falta Huevo').checked).toBe(false);
      expect(page.labelled<HTMLInputElement>('Cantidad de Arroz').value).toBe('2');
      expect(page.button('Restablecer Arroz')).toBeDefined();
      expect(page.testId('shopping-counter')).toBe('1 de 2 ingredientes marcados');
    });

    it('starts fresh for another range', async () => {
      const page = await render();
      await page.toggle('Me falta Arroz');

      await page.press('Este mes');

      expect(page.labelled<HTMLInputElement>('Me falta Arroz').checked).toBe(true);
      expect(page.testId('shopping-counter')).toBe('3 de 3 ingredientes marcados');
    });
  });

  describe('print', () => {
    it('"Imprimir" opens the print dialog once', async () => {
      const page = await render();

      expect(page.button('Imprimir')!.disabled).toBe(false);
      await page.press('Imprimir');

      expect(page.printer.calls).toBe(1);
    });

    it('"Imprimir" is disabled when no line is checked and when an edited quantity is invalid', async () => {
      const page = await render();

      await page.press('Desmarcar todo');
      expect(page.button('Imprimir')!.disabled).toBe(true);
      page.button('Imprimir')!.click();
      await page.settle();
      expect(page.printer.calls).toBe(0);

      await page.press('Marcar todo');
      expect(page.button('Imprimir')!.disabled).toBe(false);

      await page.type(page.labelled<HTMLInputElement>('Cantidad de Arroz'), 'abc');
      expect(page.button('Imprimir')!.disabled).toBe(true);
      expect(page.button('Copiar lista')!.disabled).toBe(true);
    });

    it('the print block lists only the checked lines with the edited quantity, like the copy', async () => {
      const copied: string[] = [];
      stubClipboard(async (text) => void copied.push(text));
      const page = await render();
      expect(page.printed()).toEqual(['Arroz — 1,4 kg', 'Huevo — 4 ud.']);

      await page.toggle('Me falta Huevo');
      await page.type(page.labelled<HTMLInputElement>('Cantidad de Arroz'), '500');
      await page.choose('Unidad de Arroz', 'g');

      expect(page.printed()).toEqual(['Arroz — 500 g']);
      // Drawn boxes to tick by hand, not form controls.
      const block = page.root.querySelector('[data-testid="shopping-print"]')!;
      expect(block.querySelectorAll('input')).toHaveLength(0);
      expect(block.querySelectorAll('.shopping__print-box')).toHaveLength(1);

      await page.press('Copiar lista');
      const copiedLines = copied[0].split('\n').slice(1);
      expect(copiedLines).toEqual(['- Arroz: 500 g']);
      expect(page.printed().map((row) => `- ${row.replace(' — ', ': ')}`)).toEqual(copiedLines);
    });
  });

  describe('copy', () => {
    it('copies the checked lines with the edited quantities and says so', async () => {
      const copied: string[] = [];
      stubClipboard(async (text) => void copied.push(text));
      const page = await render('/lista-compra?desde=2026-12-01&hasta=2026-12-31');
      await page.toggle('Me falta Huevo');
      await page.type(page.labelled('Cantidad de Arroz'), '750');
      await page.choose('Unidad de Arroz', 'g');
      expect(page.text('[role="status"]')).toBe('');

      await page.press('Copiar lista');

      expect(copied).toEqual([
        'Lista de la compra — Del 1 dic 2026 al 31 dic 2026\n- Arroz: 750 g\n- Leche: 500 ml',
      ]);
      expect(page.text('[role="status"]')).toBe('Lista copiada.');
      expect(page.root.querySelector('textarea')).toBeNull();

      await page.toggle('Me falta Huevo');
      expect(page.text('[role="status"]')).toBe('');
    });

    it('shows the text in a read-only textarea when the clipboard rejects', async () => {
      stubClipboard(async () => {
        throw new Error('NotAllowedError');
      });
      const page = await render();

      await page.press('Copiar lista');

      const textarea = page.labelled<HTMLTextAreaElement>('Texto de la lista');
      expect(textarea.readOnly).toBe(true);
      expect(textarea.value).toBe(
        'Lista de la compra — Del 7 dic 2026 al 13 dic 2026\n- Arroz: 1,4 kg\n- Huevo: 4 ud.',
      );
      expect(page.text('.shopping__fallback p')).toBe(
        'No se pudo copiar automáticamente. Selecciona el texto y cópialo.',
      );
      expect(page.text('[role="status"]')).toBe('');
    });

    it('falls back to the textarea when there is no clipboard at all', async () => {
      stubClipboard(null);
      const page = await render();

      await page.press('Copiar lista');

      expect(page.labelled<HTMLTextAreaElement>('Texto de la lista').value).toContain(
        '- Arroz: 1,4 kg',
      );
    });
  });
});
