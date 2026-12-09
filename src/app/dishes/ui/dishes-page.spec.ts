import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { IngredientCatalog } from '../../ingredients/application/ingredient-catalog';
import { Ingredient } from '../../ingredients/domain/ingredient';
import { IngredientUsage } from '../../ingredients/domain/ingredient-usage';
import { IngredientRepository } from '../../ingredients/domain/ingredient.repository';
import { InMemoryIngredientRepository } from '../../ingredients/testing/in-memory-ingredient.repository';
import { DishCatalog } from '../application/dish-catalog';
import { DishIngredientUsage } from '../application/dish-ingredient-usage';
import { Dish } from '../domain/dish';
import { DishPlanning } from '../domain/dish-planning';
import { DishRepository } from '../domain/dish.repository';
import { InMemoryDishRepository } from '../testing/in-memory-dish.repository';
import { StubDishPlanning } from '../testing/stub-dish-planning';
import { DishesPage } from './dishes-page';

const RICE: Ingredient = { id: 'rice', name: 'Arroz', unitType: 'mass' };
const MILK: Ingredient = { id: 'milk', name: 'Leche', unitType: 'volume' };
const TOMATO: Ingredient = { id: 'tomato', name: 'Tomate', unitType: 'unit' };

const PAELLA: Dish = {
  id: 'paella',
  name: 'Paella',
  ingredients: [
    { ingredientId: 'tomato', quantity: 2, unit: 'ud' },
    { ingredientId: 'rice', quantity: 200, unit: 'g' },
  ],
};
const FLAN: Dish = {
  id: 'flan',
  name: 'Flan',
  ingredients: [{ ingredientId: 'milk', quantity: 0.5, unit: 'l' }],
};

/** Drives the page the way a user does: through its inputs, buttons and rendered text. */
class PageDriver {
  constructor(
    private readonly fixture: ComponentFixture<DishesPage>,
    readonly repository: InMemoryDishRepository,
    readonly ingredients: InMemoryIngredientRepository,
    readonly planning: StubDishPlanning,
  ) {}

  get root(): HTMLElement {
    return this.fixture.nativeElement as HTMLElement;
  }

  /** Lets pending promises (repository calls) and the change detection they trigger finish. */
  async settle(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve));
    await this.fixture.whenStable();
  }

  text(testId: string, scope: HTMLElement = this.root): string | null {
    const text = scope.querySelector(`[data-testid="${testId}"]`)?.textContent;
    return text?.replace(/\s+/g, ' ').trim() ?? null;
  }

  /** "name | summary" of every dish row. */
  rowTexts(): string[] {
    return this.rows().map((row) => `${this.text('dish-name', row)} | ${this.text('dish-summary', row)}`);
  }

  rows(): HTMLElement[] {
    return Array.from(this.root.querySelectorAll<HTMLElement>('[data-testid="dish-row"]'));
  }

  row(name: string): HTMLElement {
    const row = this.rows().find((candidate) => this.text('dish-name', candidate) === name);
    if (!row) throw new Error(`No row for "${name}"`);
    return row;
  }

  form(): HTMLFormElement | null {
    return this.root.querySelector('form');
  }

  dialog(): HTMLDialogElement {
    return this.root.querySelector('dialog')!;
  }

  /** Any input or select of the page, found by its accessible name (label text or aria-label). */
  control<T extends HTMLInputElement | HTMLSelectElement>(name: string): T {
    const labelled = Array.from(this.root.querySelectorAll('label')).find(
      (label) => label.firstChild?.textContent?.trim() === name,
    );
    const control =
      labelled?.querySelector<T>('input, select') ??
      this.root.querySelector<T>(`[aria-label="${name}"]`);
    if (!control) throw new Error(`No control "${name}"`);
    return control;
  }

  options(name: string): string[] {
    return Array.from(this.control<HTMLSelectElement>(name).options).map((option) =>
      option.text.trim(),
    );
  }

  selected(name: string): string {
    const select = this.control<HTMLSelectElement>(name);
    return select.options[select.selectedIndex]?.text.trim() ?? '';
  }

  async type(name: string, value: string): Promise<void> {
    const input = this.control<HTMLInputElement>(name);
    input.value = value;
    input.dispatchEvent(new Event('input'));
    await this.settle();
  }

  async choose(name: string, optionText: string): Promise<void> {
    const select = this.control<HTMLSelectElement>(name);
    const option = Array.from(select.options).find((item) => item.text.trim() === optionText);
    if (!option) throw new Error(`No option "${optionText}" in "${name}"`);
    select.value = option.value;
    select.dispatchEvent(new Event('change'));
    await this.settle();
  }

  button(buttonText: string, scope: HTMLElement = this.root): HTMLButtonElement {
    const button = Array.from(scope.querySelectorAll('button')).find(
      (candidate) => candidate.textContent?.trim() === buttonText,
    );
    if (!button) throw new Error(`No button "${buttonText}"`);
    return button;
  }

  async click(buttonText: string, scope: HTMLElement = this.root): Promise<void> {
    this.button(buttonText, scope).click();
    await this.settle();
  }

  async addLine(ingredient: string, quantity: string, unit?: string): Promise<void> {
    await this.choose('Ingrediente', ingredient);
    await this.type('Cantidad', quantity);
    if (unit) await this.choose('Unidad', unit);
    await this.click('Añadir ingrediente');
  }

  /** "ingredient | quantity | unit" of every line in the dish form. */
  lineTexts(): string[] {
    return this.lines().map((line) => {
      const name = this.text('dish-line-name', line);
      return [name, this.control(`Cantidad de ${name}`).value, this.selected(`Unidad de ${name}`)].join(' | ');
    });
  }

  lines(): HTMLElement[] {
    return Array.from(this.root.querySelectorAll<HTMLElement>('[data-testid="dish-line"]'));
  }

  line(ingredient: string): HTMLElement {
    const line = this.lines().find((candidate) => this.text('dish-line-name', candidate) === ingredient);
    if (!line) throw new Error(`No line for "${ingredient}"`);
    return line;
  }
}

async function renderPage(
  dishes: readonly Dish[] = [],
  ingredients: readonly Ingredient[] = [RICE, MILK, TOMATO],
  plannedDays: Record<string, number> = {},
): Promise<PageDriver> {
  const repository = new InMemoryDishRepository(dishes);
  const ingredientRepository = new InMemoryIngredientRepository(ingredients);
  const planning = new StubDishPlanning(plannedDays);
  TestBed.configureTestingModule({
    imports: [DishesPage],
    providers: [
      provideRouter([]),
      IngredientCatalog,
      DishCatalog,
      { provide: DishRepository, useValue: repository },
      { provide: IngredientRepository, useValue: ingredientRepository },
      { provide: IngredientUsage, useClass: DishIngredientUsage },
      { provide: DishPlanning, useValue: planning },
    ],
  });
  const page = new PageDriver(
    TestBed.createComponent(DishesPage),
    repository,
    ingredientRepository,
    planning,
  );
  await page.settle();
  return page;
}

/** jsdom does not implement the modal methods of `<dialog>`; this mirrors the browser behaviour the page relies on. */
function stubDialogMethods(): void {
  const dialog = HTMLDialogElement.prototype;
  dialog.showModal = function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  dialog.close = function (this: HTMLDialogElement) {
    this.removeAttribute('open');
    this.dispatchEvent(new Event('close'));
  };
}

describe('DishesPage', () => {
  beforeAll(stubDialogMethods);

  describe('list', () => {
    it('shows the empty state when there are no dishes', async () => {
      const page = await renderPage();

      expect(page.text('dishes-empty')).toBe('Todavía no hay platos.');
      expect(page.rows()).toEqual([]);
    });

    it('lists each dish, sorted, with a summary of its lines sorted by ingredient name', async () => {
      const page = await renderPage([PAELLA, FLAN]);

      expect(page.rowTexts()).toEqual(['Flan | Leche 0,5 l', 'Paella | Arroz 200 g · Tomate 2 ud.']);
      expect(page.text('dishes-empty')).toBeNull();
      for (const row of page.rows()) {
        expect(page.button('Editar', row)).toBeTruthy();
        expect(page.button('Eliminar', row)).toBeTruthy();
      }
    });

    it('shows the current name of each ingredient', async () => {
      const page = await renderPage([PAELLA], [{ ...RICE, name: 'Arroz bomba' }, TOMATO]);

      expect(page.rowTexts()).toEqual(['Paella | Arroz bomba 200 g · Tomate 2 ud.']);
    });

    it('asks to create ingredients first, without a dish form, when the catalog is empty', async () => {
      const page = await renderPage([], []);

      expect(page.text('dishes-no-ingredients')).toBe('Primero crea ingredientes.');
      const link = page.root.querySelector('[data-testid="dishes-no-ingredients"] a');
      expect(link?.getAttribute('href')).toBe('/ingredientes');
      expect(page.form()).toBeNull();
      expect(page.text('dishes-empty')).toBe('Todavía no hay platos.');
    });

    it('shows repository failures', async () => {
      const page = await renderPage();
      page.repository.failure = new Error('disk full');

      await page.type('Nombre', 'Paella');
      await page.addLine('Arroz', '200');
      await page.click('Guardar');

      expect(page.text('dishes-error')).toBe('No se pudo guardar el plato: disk full');
      expect(page.rows()).toEqual([]);
      expect(page.control('Nombre').value).toBe('Paella');
    });
  });

  describe('new dish', () => {
    it('is titled "Nuevo plato" and offers every ingredient with its default unit', async () => {
      const page = await renderPage();

      expect(page.form()?.getAttribute('aria-label')).toBe('Nuevo plato');
      expect(page.form()?.querySelector('h2')?.textContent).toBe('Nuevo plato');
      expect(page.options('Ingrediente')).toEqual(['Arroz', 'Leche', 'Tomate']);
      expect(page.control('Cantidad').getAttribute('inputmode')).toBe('decimal');

      expect(page.options('Unidad')).toEqual(['g', 'kg']);
      expect(page.selected('Unidad')).toBe('g');
      await page.choose('Ingrediente', 'Leche');
      expect(page.options('Unidad')).toEqual(['ml', 'l']);
      expect(page.selected('Unidad')).toBe('ml');
      await page.choose('Ingrediente', 'Tomate');
      expect(page.options('Unidad')).toEqual(['ud.']);
      expect(page.selected('Unidad')).toBe('ud.');
    });

    it('creates a dish with two ingredients and clears the form', async () => {
      const page = await renderPage();

      await page.type('Nombre', '  Arroz   con tomate ');
      await page.addLine('Arroz', '0,5', 'kg');
      await page.addLine('Tomate', ' 2 ');
      expect(page.lineTexts()).toEqual(['Arroz | 0,5 | kg', 'Tomate | 2 | ud.']);
      await page.click('Guardar');

      expect(page.repository.stored()).toEqual([
        {
          id: expect.any(String),
          name: 'Arroz con tomate',
          ingredients: [
            { ingredientId: 'rice', quantity: 0.5, unit: 'kg' },
            { ingredientId: 'tomato', quantity: 2, unit: 'ud' },
          ],
        },
      ]);
      expect(page.rowTexts()).toEqual(['Arroz con tomate | Arroz 0,5 kg · Tomate 2 ud.']);
      expect(page.control('Nombre').value).toBe('');
      expect(page.lines()).toEqual([]);
      expect(page.text('name-error')).toBeNull();
      expect(page.text('lines-error')).toBeNull();
    });

    it('offers only the ingredients that are not yet in the dish', async () => {
      const page = await renderPage();

      await page.addLine('Leche', '1');
      expect(page.options('Ingrediente')).toEqual(['Arroz', 'Tomate']);
      await page.addLine('Arroz', '1');
      await page.addLine('Tomate', '1');
      expect(page.root.querySelector('[aria-label="Añadir ingrediente"]')).toBeNull();

      await page.click('Quitar', page.line('Leche'));
      expect(page.options('Ingrediente')).toEqual(['Leche']);
      expect(page.selected('Unidad')).toBe('ml');
      expect(page.lineTexts()).toEqual(['Arroz | 1 | g', 'Tomate | 1 | ud.']);
    });

    it('does not add a line without a valid quantity', async () => {
      const page = await renderPage();

      await page.click('Añadir ingrediente');
      expect(page.text('new-line-error')).toBe('La cantidad es obligatoria.');

      for (const quantity of ['0', 'abc', '1,2345', '100000,001']) {
        await page.addLine('Arroz', quantity);
        expect(page.text('new-line-error'), quantity).toBe(
          'Cantidad no válida: usa un número mayor que 0 con hasta 3 decimales.',
        );
      }
      expect(page.lines()).toEqual([]);

      await page.addLine('Arroz', '0.5');
      expect(page.text('new-line-error')).toBeNull();
      expect(page.lineTexts()).toEqual(['Arroz | 0.5 | g']);
      expect(page.control('Cantidad').value).toBe('');
    });

    it('requires a name and at least one ingredient', async () => {
      const page = await renderPage();

      expect(page.text('name-error')).toBeNull();
      expect(page.text('lines-error')).toBeNull();
      await page.click('Guardar');

      expect(page.text('name-error')).toBe('El nombre es obligatorio.');
      expect(page.text('lines-error')).toBe('Añade al menos un ingrediente.');
      expect(page.repository.stored()).toEqual([]);

      await page.addLine('Arroz', '1');
      expect(page.text('lines-error')).toBeNull();
    });

    it('rejects a name longer than 80 characters', async () => {
      const page = await renderPage();

      await page.type('Nombre', 'a'.repeat(81));
      await page.addLine('Arroz', '1');
      await page.click('Guardar');

      expect(page.text('name-error')).toBe('Máximo 80 caracteres.');
      expect(page.repository.stored()).toEqual([]);
    });

    it('rejects a duplicate name until the user changes it', async () => {
      const page = await renderPage([PAELLA]);

      await page.type('Nombre', ' PAÉLLA ');
      await page.addLine('Arroz', '1');
      await page.click('Guardar');

      expect(page.text('name-error')).toBe('Ya existe un plato con ese nombre.');
      expect(page.repository.stored()).toEqual([PAELLA]);
      expect(page.lineTexts()).toEqual(['Arroz | 1 | g']);

      await page.type('Nombre', 'Paella marinera');
      expect(page.text('name-error')).toBeNull();
    });

    it('does not save while the quantity of a line is invalid', async () => {
      const page = await renderPage();
      await page.type('Nombre', 'Paella');
      await page.addLine('Arroz', '200');

      await page.type('Cantidad de Arroz', '');
      await page.click('Guardar');
      expect(page.text('quantity-error', page.line('Arroz'))).toBe('La cantidad es obligatoria.');

      await page.type('Cantidad de Arroz', '-3');
      await page.click('Guardar');
      expect(page.text('quantity-error', page.line('Arroz'))).toBe(
        'Cantidad no válida: usa un número mayor que 0 con hasta 3 decimales.',
      );
      expect(page.repository.stored()).toEqual([]);

      await page.type('Cantidad de Arroz', '0,25');
      await page.choose('Unidad de Arroz', 'kg');
      await page.click('Guardar');
      expect(page.rowTexts()).toEqual(['Paella | Arroz 0,25 kg']);
    });

    it('"Cancelar" empties the form', async () => {
      const page = await renderPage();
      await page.type('Nombre', 'Paella');
      await page.addLine('Arroz', '200');

      await page.click('Cancelar');

      expect(page.control('Nombre').value).toBe('');
      expect(page.lines()).toEqual([]);
      expect(page.repository.stored()).toEqual([]);
    });
  });

  describe('edit dish', () => {
    it('loads the dish in the form, titled with its name', async () => {
      const page = await renderPage([PAELLA, FLAN]);

      await page.click('Editar', page.row('Paella'));

      expect(page.form()?.getAttribute('aria-label')).toBe('Editar «Paella»');
      expect(page.form()?.querySelector('h2')?.textContent).toBe('Editar «Paella»');
      expect(page.control('Nombre').value).toBe('Paella');
      expect(page.lineTexts()).toEqual(['Arroz | 200 | g', 'Tomate | 2 | ud.']);
      expect(page.options('Unidad de Arroz')).toEqual(['g', 'kg']);
      expect(page.options('Unidad de Tomate')).toEqual(['ud.']);
      expect(page.options('Ingrediente')).toEqual(['Leche']);
    });

    it('writes quantities so that they read back as the same number', async () => {
      const big: Dish = {
        id: 'big',
        name: 'Banquete',
        ingredients: [{ ingredientId: 'rice', quantity: 12500.5, unit: 'g' }],
      };
      const page = await renderPage([big]);
      expect(page.rowTexts()).toEqual(['Banquete | Arroz 12.500,5 g']);

      await page.click('Editar', page.row('Banquete'));
      expect(page.lineTexts()).toEqual(['Arroz | 12500,5 | g']);
      await page.click('Guardar');

      expect(page.repository.stored()).toEqual([big]);
    });

    it('changes quantity and unit, removes a line and adds another', async () => {
      const page = await renderPage([PAELLA, FLAN]);
      await page.click('Editar', page.row('Paella'));

      await page.type('Cantidad de Arroz', '0,3');
      await page.choose('Unidad de Arroz', 'kg');
      await page.click('Quitar', page.line('Tomate'));
      await page.addLine('Leche', '100');
      await page.click('Guardar');

      expect(page.repository.stored()).toEqual([
        {
          id: 'paella',
          name: 'Paella',
          ingredients: [
            { ingredientId: 'rice', quantity: 0.3, unit: 'kg' },
            { ingredientId: 'milk', quantity: 100, unit: 'ml' },
          ],
        },
        FLAN,
      ]);
      expect(page.rowTexts()).toEqual(['Flan | Leche 0,5 l', 'Paella | Arroz 0,3 kg · Leche 100 ml']);
      expect(page.form()?.getAttribute('aria-label')).toBe('Nuevo plato');
      expect(page.lines()).toEqual([]);
    });

    it('allows keeping the own name and rejects the name of another dish', async () => {
      const page = await renderPage([PAELLA, FLAN]);
      await page.click('Editar', page.row('Paella'));

      await page.type('Nombre', 'flan');
      await page.click('Guardar');
      expect(page.text('name-error')).toBe('Ya existe un plato con ese nombre.');
      expect(page.repository.stored()).toEqual([PAELLA, FLAN]);

      await page.type('Nombre', 'PAELLA');
      await page.click('Guardar');
      expect(page.rowTexts()[1]).toBe('PAELLA | Arroz 200 g · Tomate 2 ud.');
    });

    it('requires at least one ingredient', async () => {
      const page = await renderPage([FLAN]);
      await page.click('Editar', page.row('Flan'));

      await page.click('Quitar', page.line('Leche'));
      await page.click('Guardar');

      expect(page.text('lines-error')).toBe('Añade al menos un ingrediente.');
      expect(page.repository.stored()).toEqual([FLAN]);
    });

    it('"Cancelar" goes back to a new dish without saving', async () => {
      const page = await renderPage([PAELLA]);
      await page.click('Editar', page.row('Paella'));
      await page.type('Nombre', 'Otra cosa');

      await page.click('Cancelar');

      expect(page.form()?.getAttribute('aria-label')).toBe('Nuevo plato');
      expect(page.control('Nombre').value).toBe('');
      expect(page.lines()).toEqual([]);
      expect(page.repository.stored()).toEqual([PAELLA]);
    });
  });

  describe('delete dish', () => {
    it('asks for confirmation and deletes the dish when confirmed', async () => {
      const page = await renderPage([PAELLA, FLAN]);

      await page.click('Eliminar', page.row('Paella'));

      expect(page.dialog().open).toBe(true);
      expect(page.dialog().querySelector('p')?.textContent?.trim()).toBe('¿Eliminar el plato «Paella»?');
      expect(page.repository.stored()).toEqual([PAELLA, FLAN]);

      await page.click('Eliminar', page.dialog());

      expect(page.dialog().open).toBe(false);
      expect(page.rowTexts()).toEqual(['Flan | Leche 0,5 l']);
      expect(page.repository.stored()).toEqual([FLAN]);
    });

    it('keeps the dish when the confirmation is cancelled', async () => {
      const page = await renderPage([PAELLA]);

      await page.click('Eliminar', page.row('Paella'));
      await page.click('Cancelar', page.dialog());

      expect(page.dialog().open).toBe(false);
      expect(page.repository.stored()).toEqual([PAELLA]);
    });

    it('leaves the form ready for a new dish when the dish being edited is deleted', async () => {
      const page = await renderPage([PAELLA]);
      await page.click('Editar', page.row('Paella'));

      await page.click('Eliminar', page.row('Paella'));
      await page.click('Eliminar', page.dialog());

      expect(page.form()?.getAttribute('aria-label')).toBe('Nuevo plato');
      expect(page.lines()).toEqual([]);
    });
  });

  describe('delete planned dish', () => {
    it('shows no warning and does not unplan a dish without planned days', async () => {
      const page = await renderPage([PAELLA, FLAN], undefined, { flan: 2 });

      await page.click('Eliminar', page.row('Paella'));

      expect(page.dialog().open).toBe(true);
      expect(page.text('dish-planned-warning')).toBeNull();
      await page.click('Eliminar', page.dialog());

      expect(page.planning.unplanned).toEqual([]);
      expect(page.repository.stored()).toEqual([FLAN]);
      expect(page.rowTexts()).toEqual(['Flan | Leche 0,5 l']);
    });

    it('warns that a dish planned on 1 day will be removed from it', async () => {
      const page = await renderPage([PAELLA], undefined, { paella: 1 });

      await page.click('Eliminar', page.row('Paella'));

      expect(page.dialog().open).toBe(true);
      expect(page.dialog().querySelector('p')?.textContent?.trim()).toBe('¿Eliminar el plato «Paella»?');
      expect(page.text('dish-planned-warning', page.dialog())).toBe(
        'Está en 1 día del calendario y se quitará de ellos.',
      );
    });

    it('warns that a dish planned on 3 days will be removed from them', async () => {
      const page = await renderPage([PAELLA], undefined, { paella: 3 });

      await page.click('Eliminar', page.row('Paella'));

      expect(page.text('dish-planned-warning', page.dialog())).toBe(
        'Está en 3 días del calendario y se quitará de ellos.',
      );
    });

    it('unplans the dish first and then deletes it when confirmed', async () => {
      const page = await renderPage([PAELLA, FLAN], undefined, { paella: 3 });
      const order: string[] = [];
      const unplan = page.planning.unplan.bind(page.planning);
      vi.spyOn(page.planning, 'unplan').mockImplementation(async (id) => {
        order.push(`unplan ${id}`);
        await unplan(id);
      });
      const remove = page.repository.delete.bind(page.repository);
      vi.spyOn(page.repository, 'delete').mockImplementation(async (id) => {
        order.push(`delete ${id}`);
        await remove(id);
      });

      await page.click('Eliminar', page.row('Paella'));
      await page.click('Eliminar', page.dialog());

      expect(order).toEqual(['unplan paella', 'delete paella']);
      expect(page.planning.unplanned).toEqual(['paella']);
      expect(page.repository.stored()).toEqual([FLAN]);
      expect(page.rowTexts()).toEqual(['Flan | Leche 0,5 l']);
      expect(page.dialog().open).toBe(false);
    });

    it('keeps the dish and its planning when the confirmation is cancelled', async () => {
      const page = await renderPage([PAELLA], undefined, { paella: 2 });

      await page.click('Eliminar', page.row('Paella'));
      await page.click('Cancelar', page.dialog());

      expect(page.dialog().open).toBe(false);
      expect(page.planning.unplanned).toEqual([]);
      expect(await page.planning.plannedDaysCount('paella')).toBe(2);
      expect(page.repository.stored()).toEqual([PAELLA]);
    });

    it('shows the repository error and keeps the dish when its delete fails after unplanning', async () => {
      const page = await renderPage([PAELLA], undefined, { paella: 2 });

      await page.click('Eliminar', page.row('Paella'));
      page.repository.failure = new Error('disk full');
      await page.click('Eliminar', page.dialog());

      expect(page.text('dishes-error')).toBe('No se pudo eliminar el plato: disk full');
      expect(page.rowTexts()).toEqual(['Paella | Arroz 200 g · Tomate 2 ud.']);
      expect(page.planning.unplanned).toEqual(['paella']);
      expect(page.text('dish-planning-error')).toBeNull();
    });

    it('shows the calendar error, without opening the dialog, when the planned days cannot be read', async () => {
      const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
      const page = await renderPage([PAELLA], undefined, { paella: 2 });
      page.planning.failure = new Error('db locked');

      await page.click('Eliminar', page.row('Paella'));

      expect(page.text('dish-planning-error')).toBe('No se pudo consultar el calendario: db locked');
      expect(page.root.querySelector('[data-testid="dish-planning-error"]')?.getAttribute('role')).toBe(
        'alert',
      );
      expect(page.dialog().open).toBe(false);
      expect(page.repository.stored()).toEqual([PAELLA]);
      expect(consoleError).not.toHaveBeenCalled();

      page.planning.failure = null;
      await page.click('Eliminar', page.row('Paella'));

      expect(page.text('dish-planning-error')).toBeNull();
      expect(page.dialog().open).toBe(true);
      consoleError.mockRestore();
    });

    it('shows the calendar error and keeps the dish when it cannot be unplanned', async () => {
      const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
      const page = await renderPage([PAELLA], undefined, { paella: 2 });

      await page.click('Eliminar', page.row('Paella'));
      page.planning.failure = new Error('db locked');
      await page.click('Eliminar', page.dialog());

      expect(page.text('dish-planning-error')).toBe(
        'No se pudo quitar el plato del calendario: db locked',
      );
      expect(page.dialog().open).toBe(false);
      expect(page.planning.unplanned).toEqual([]);
      expect(page.repository.stored()).toEqual([PAELLA]);
      expect(page.rowTexts()).toEqual(['Paella | Arroz 200 g · Tomate 2 ud.']);
      expect(page.text('dishes-error')).toBeNull();
      expect(consoleError).not.toHaveBeenCalled();
      consoleError.mockRestore();
    });
  });

  describe('repeated submits', () => {
    it('disables "Guardar" while saving and ignores a second submit', async () => {
      const page = await renderPage();
      let finishSave = () => {};
      const create = vi.spyOn(page.repository, 'create').mockReturnValue(
        new Promise<void>((resolve) => (finishSave = resolve)),
      );
      await page.type('Nombre', 'Paella');
      await page.addLine('Arroz', '200');

      await page.click('Guardar');
      expect(page.button('Guardar').disabled).toBe(true);
      page.form()?.dispatchEvent(new Event('submit'));
      await page.settle();
      expect(create).toHaveBeenCalledTimes(1);

      finishSave();
      await page.settle();

      expect(page.button('Guardar').disabled).toBe(false);
      expect(page.rowTexts()).toEqual(['Paella | Arroz 200 g']);
      expect(page.text('name-error')).toBeNull();
      expect(page.text('lines-error')).toBeNull();
    });

    it('saves once on a double click and shows no validation message', async () => {
      const page = await renderPage();
      await page.type('Nombre', 'Paella');
      await page.addLine('Arroz', '200');

      for (const detail of [1, 2]) {
        page.button('Guardar').dispatchEvent(
          new MouseEvent('click', { bubbles: true, cancelable: true, detail }),
        );
        await page.settle();
      }

      expect(page.repository.saves).toBe(1);
      expect(page.rowTexts()).toEqual(['Paella | Arroz 200 g']);
      expect(page.text('name-error')).toBeNull();
      expect(page.text('lines-error')).toBeNull();
    });
  });
});
