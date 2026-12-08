import { ComponentFixture, TestBed } from '@angular/core/testing';
import { IngredientCatalog } from '../application/ingredient-catalog';
import { Ingredient } from '../domain/ingredient';
import { IngredientRepository } from '../domain/ingredient.repository';
import { InMemoryIngredientRepository } from '../testing/in-memory-ingredient.repository';
import { IngredientsPage } from './ingredients-page';

const SUGAR: Ingredient = { id: 'sugar', name: 'Azúcar', unitType: 'mass' };
const MILK: Ingredient = { id: 'milk', name: 'Leche', unitType: 'volume' };

/** Drives the page the way a user does: through its inputs, buttons and rendered text. */
class PageDriver {
  constructor(
    private readonly fixture: ComponentFixture<IngredientsPage>,
    readonly repository: InMemoryIngredientRepository,
  ) {}

  private get root(): HTMLElement {
    return this.fixture.nativeElement as HTMLElement;
  }

  /** Lets pending promises (repository calls) and the change detection they trigger finish. */
  async settle(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve));
    await this.fixture.whenStable();
  }

  rows(): HTMLElement[] {
    return Array.from(this.root.querySelectorAll<HTMLElement>('[data-testid="ingredient-row"]'));
  }

  /** Name and unit type label of every row that is not being edited. */
  rowTexts(): string[] {
    return this.rows().map((row) =>
      ['ingredient-name', 'ingredient-unit']
        .map((id) => row.querySelector(`[data-testid="${id}"]`)?.textContent?.trim())
        .join(' | '),
    );
  }

  row(name: string): HTMLElement {
    const row = this.rows().find((candidate) => candidate.textContent?.includes(name));
    if (!row) throw new Error(`No row for "${name}"`);
    return row;
  }

  createForm(): HTMLElement {
    return this.root.querySelector<HTMLElement>('form[aria-label="Nuevo ingrediente"]')!;
  }

  dialog(): HTMLDialogElement {
    return this.root.querySelector('dialog')!;
  }

  text(testId: string): string | null {
    return this.root.querySelector(`[data-testid="${testId}"]`)?.textContent?.trim() ?? null;
  }

  nameError(scope: HTMLElement): string | null {
    return scope.querySelector('[data-testid="name-error"]')?.textContent?.trim() ?? null;
  }

  async typeName(scope: HTMLElement, value: string): Promise<void> {
    const input = scope.querySelector<HTMLInputElement>('input')!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    await this.settle();
  }

  async chooseUnitType(scope: HTMLElement, label: string): Promise<void> {
    const select = scope.querySelector<HTMLSelectElement>('select')!;
    const option = Array.from(select.options).find((item) => item.text.trim() === label);
    if (!option) throw new Error(`No unit type "${label}"`);
    select.value = option.value;
    select.dispatchEvent(new Event('change'));
    await this.settle();
  }

  async click(scope: HTMLElement, buttonText: string): Promise<void> {
    const button = Array.from(scope.querySelectorAll('button')).find(
      (candidate) => candidate.textContent?.trim() === buttonText,
    );
    if (!button) throw new Error(`No button "${buttonText}"`);
    button.click();
    await this.settle();
  }
}

async function renderPage(stored: readonly Ingredient[] = []): Promise<PageDriver> {
  const repository = new InMemoryIngredientRepository(stored);
  TestBed.configureTestingModule({
    imports: [IngredientsPage],
    providers: [IngredientCatalog, { provide: IngredientRepository, useValue: repository }],
  });
  const page = new PageDriver(TestBed.createComponent(IngredientsPage), repository);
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

describe('IngredientsPage', () => {
  beforeAll(stubDialogMethods);

  it('shows the empty state when there are no ingredients', async () => {
    const page = await renderPage();

    expect(page.text('ingredients-empty')).toBe('Todavía no hay ingredientes.');
    expect(page.rows()).toEqual([]);
  });

  it('lists each ingredient with its name and unit type label, sorted', async () => {
    const page = await renderPage([MILK, SUGAR, { id: 'egg', name: 'Huevo', unitType: 'unit' }]);

    expect(page.rowTexts()).toEqual([
      'Azúcar | Peso (g, kg)',
      'Huevo | Unidades',
      'Leche | Volumen (ml, l)',
    ]);
    expect(page.text('ingredients-empty')).toBeNull();
  });

  it('creates an ingredient and clears the form', async () => {
    const page = await renderPage([SUGAR]);

    await page.typeName(page.createForm(), '  Aceite   de oliva ');
    await page.chooseUnitType(page.createForm(), 'Volumen (ml, l)');
    await page.click(page.createForm(), 'Añadir');

    expect(page.rowTexts()).toEqual(['Aceite de oliva | Volumen (ml, l)', 'Azúcar | Peso (g, kg)']);
    expect(page.repository.stored()).toHaveLength(2);
    expect(page.createForm().querySelector('input')?.value).toBe('');
    expect(page.nameError(page.createForm())).toBeNull();
  });

  it('requires a name', async () => {
    const page = await renderPage();

    expect(page.nameError(page.createForm())).toBeNull();
    await page.click(page.createForm(), 'Añadir');

    expect(page.nameError(page.createForm())).toBe('El nombre es obligatorio.');
    expect(page.repository.stored()).toEqual([]);
  });

  it('rejects a name longer than 60 characters', async () => {
    const page = await renderPage();

    await page.typeName(page.createForm(), 'a'.repeat(61));
    await page.click(page.createForm(), 'Añadir');

    expect(page.nameError(page.createForm())).toBe('Máximo 60 caracteres.');
    expect(page.repository.stored()).toEqual([]);
  });

  it('rejects a duplicate name until the user changes it', async () => {
    const page = await renderPage([SUGAR]);

    await page.typeName(page.createForm(), 'azucar');
    await page.click(page.createForm(), 'Añadir');

    expect(page.nameError(page.createForm())).toBe('Ya existe un ingrediente con ese nombre.');
    expect(page.repository.stored()).toEqual([SUGAR]);

    await page.typeName(page.createForm(), 'azucar glas');
    expect(page.nameError(page.createForm())).toBeNull();
  });

  it('edits the name and unit type of a row inline', async () => {
    const page = await renderPage([SUGAR, MILK]);

    await page.click(page.row('Leche'), 'Editar');
    const editing = page.rows()[1];
    expect(editing.querySelector('input')?.value).toBe('Leche');
    expect(editing.querySelector('select')?.value).toBe('volume');

    await page.typeName(editing, 'Yogur');
    await page.chooseUnitType(editing, 'Unidades');
    await page.click(editing, 'Guardar');

    expect(page.rowTexts()).toEqual(['Azúcar | Peso (g, kg)', 'Yogur | Unidades']);
    expect(page.repository.stored()).toEqual([SUGAR, { id: 'milk', name: 'Yogur', unitType: 'unit' }]);
  });

  it('applies the same validation when editing, and allows keeping the own name', async () => {
    const page = await renderPage([SUGAR, MILK]);
    await page.click(page.row('Leche'), 'Editar');
    const editing = () => page.rows()[1];

    await page.typeName(editing(), '');
    await page.click(editing(), 'Guardar');
    expect(page.nameError(editing())).toBe('El nombre es obligatorio.');

    await page.typeName(editing(), 'a'.repeat(61));
    await page.click(editing(), 'Guardar');
    expect(page.nameError(editing())).toBe('Máximo 60 caracteres.');

    await page.typeName(editing(), 'AZUCAR');
    await page.click(editing(), 'Guardar');
    expect(page.nameError(editing())).toBe('Ya existe un ingrediente con ese nombre.');
    expect(page.repository.stored()).toEqual([SUGAR, MILK]);

    await page.typeName(editing(), 'LECHE');
    await page.click(editing(), 'Guardar');
    expect(page.rowTexts()).toEqual(['Azúcar | Peso (g, kg)', 'LECHE | Volumen (ml, l)']);
  });

  it('cancels an edit without saving', async () => {
    const page = await renderPage([SUGAR]);

    await page.click(page.row('Azúcar'), 'Editar');
    await page.typeName(page.rows()[0], 'Sal');
    await page.click(page.rows()[0], 'Cancelar');

    expect(page.rowTexts()).toEqual(['Azúcar | Peso (g, kg)']);
    expect(page.repository.stored()).toEqual([SUGAR]);
  });

  it('asks for confirmation and deletes the ingredient when confirmed', async () => {
    const page = await renderPage([SUGAR, MILK]);

    await page.click(page.row('Azúcar'), 'Eliminar');

    expect(page.dialog().open).toBe(true);
    expect(page.dialog().querySelector('p')?.textContent?.trim()).toBe('¿Eliminar «Azúcar»?');
    expect(page.repository.stored()).toEqual([SUGAR, MILK]);

    await page.click(page.dialog(), 'Eliminar');

    expect(page.dialog().open).toBe(false);
    expect(page.rowTexts()).toEqual(['Leche | Volumen (ml, l)']);
    expect(page.repository.stored()).toEqual([MILK]);
  });

  it('keeps the ingredient when the confirmation is cancelled', async () => {
    const page = await renderPage([SUGAR]);

    await page.click(page.row('Azúcar'), 'Eliminar');
    await page.click(page.dialog(), 'Cancelar');

    expect(page.dialog().open).toBe(false);
    expect(page.rowTexts()).toEqual(['Azúcar | Peso (g, kg)']);
    expect(page.repository.stored()).toEqual([SUGAR]);
  });

  it('shows repository failures', async () => {
    const page = await renderPage();
    page.repository.failure = new Error('disk full');

    await page.typeName(page.createForm(), 'Sal');
    await page.click(page.createForm(), 'Añadir');

    expect(page.text('ingredients-error')).toBe('No se pudo guardar el ingrediente: disk full');
    expect(page.rows()).toEqual([]);
  });
});
