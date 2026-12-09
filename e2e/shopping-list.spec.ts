import { expect, Locator, Page, test } from '@playwright/test';

// "Copiar lista" is read back from the clipboard.
test.use({ permissions: ['clipboard-read', 'clipboard-write'] });

const nav = (page: Page): Locator => page.getByRole('navigation');
const day = (page: Page, date: string): Locator =>
  page.locator(`[data-testid="calendar-day"][data-date="${date}"]`);
const panelChips = (page: Page): Locator => page.getByTestId('dish-chip');
const lines = (page: Page): Locator => page.getByTestId('shopping-line');
const line = (page: Page, ingredient: string): Locator =>
  lines(page).filter({ has: page.getByRole('checkbox', { name: `Me falta ${ingredient}` }) });
const counter = (page: Page): Locator => page.getByTestId('shopping-counter');
const rangeTitle = (page: Page): Locator => page.getByTestId('shopping-range-title');

/** The calendar draws the grid at once, but the panel only after the dishes load. */
async function waitForCalendar(page: Page): Promise<void> {
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(panelChips(page).or(page.getByTestId('calendar-no-dishes')).first()).toBeVisible();
}

/** The list, the empty state or the range alert: the page has read the plan of its range. */
async function waitForShoppingList(page: Page): Promise<void> {
  await expect(
    lines(page)
      .or(page.getByTestId('shopping-empty'))
      .or(page.getByTestId('shopping-range-error'))
      .first(),
  ).toBeVisible();
}

async function goToShoppingList(page: Page): Promise<void> {
  await nav(page).getByRole('link', { name: 'Lista de la compra' }).click();
  await expect(page).toHaveURL(/\/lista-compra/);
  await waitForShoppingList(page);
}

async function createIngredient(page: Page, name: string, unitType: string): Promise<void> {
  const form = page.getByRole('form', { name: 'Nuevo ingrediente' });
  await form.getByLabel('Nombre').fill(name);
  await form.getByLabel('Tipo de unidad').selectOption({ label: unitType });
  await form.getByRole('button', { name: 'Añadir' }).click();
  await expect(page.getByTestId('ingredient-row').filter({ hasText: name })).toBeVisible();
}

async function createDish(
  page: Page,
  name: string,
  ...ingredients: [ingredient: string, quantity: string, unit: string][]
): Promise<void> {
  const form = page.getByRole('form', { name: 'Nuevo plato' });
  await form.getByLabel('Nombre').fill(name);
  for (const [ingredient, quantity, unit] of ingredients) {
    await form
      .getByRole('combobox', { name: 'Ingrediente', exact: true })
      .selectOption({ label: ingredient });
    await form.getByRole('textbox', { name: 'Cantidad', exact: true }).fill(quantity);
    await form.getByRole('combobox', { name: 'Unidad', exact: true }).selectOption({ label: unit });
    await form.getByRole('button', { name: 'Añadir ingrediente' }).click();
    await expect(form.getByLabel(`Cantidad de ${ingredient}`)).toBeVisible();
  }
  await form.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByTestId('dish-row').filter({ hasText: name })).toBeVisible();
}

/**
 * Plans a dish on a day by dragging its chip with explicit mouse steps: the CDK starts a drag
 * only after the pointer moves a few pixels with the button down, and follows `mousemove`.
 */
async function plan(page: Page, dish: string, date: string): Promise<void> {
  const source = panelChips(page).filter({ hasText: dish });
  const target = day(page, date);
  await target.scrollIntoViewIfNeeded();
  await source.hover();
  const from = (await source.boundingBox())!;
  const box = (await target.boundingBox())!;
  const to = { x: box.x + box.width / 2, y: box.y + box.height * 0.7 };
  await page.mouse.down();
  await page.mouse.move(from.x + from.width / 2 + 6, from.y + from.height / 2 + 6, { steps: 3 });
  await page.mouse.move(to.x, to.y, { steps: 12 });
  await page.mouse.move(to.x + 2, to.y + 2, { steps: 2 });
  await page.mouse.up();
  await expect(page.locator('.cdk-drag-preview')).toHaveCount(0);
  await expect(target.getByTestId('planned-meal').filter({ hasText: dish })).toHaveCount(1);
}

/**
 * This week (7 to 13 December 2026): "Paella" (1 kg of rice) on Monday and "Arroz blanco"
 * (200 g of rice, 2 eggs) on Tuesday. Next week: "Paella" on Tuesday 15.
 */
test.beforeEach(async ({ page }) => {
  // Wednesday 9 December 2026, so the presets never depend on the real date.
  await page.clock.setFixedTime(new Date(2026, 11, 9, 12, 0, 0));
  await page.goto('/');
  await waitForCalendar(page);

  await nav(page).getByRole('link', { name: 'Ingredientes' }).click();
  await expect(page.getByTestId('ingredients-empty')).toBeVisible();
  await createIngredient(page, 'Arroz', 'Peso (g, kg)');
  await createIngredient(page, 'Huevo', 'Unidades');

  await nav(page).getByRole('link', { name: 'Platos' }).click();
  // /platos renders its content only after both catalogs load; text typed before is lost.
  await expect(page.getByTestId('dishes-empty')).toBeVisible();
  await createDish(page, 'Paella', ['Arroz', '1', 'kg']);
  await createDish(page, 'Arroz blanco', ['Arroz', '200', 'g'], ['Huevo', '2', 'ud.']);

  await nav(page).getByRole('link', { name: 'Calendario' }).click();
  await waitForCalendar(page);
  await plan(page, 'Paella', '2026-12-07');
  await plan(page, 'Arroz blanco', '2026-12-08');
  await plan(page, 'Paella', '2026-12-15');

  await goToShoppingList(page);
});

test('sums 1 kg and 200 g of an ingredient into one line of 1,2 kg', async ({ page }) => {
  await expect(page).toHaveURL(/\/lista-compra$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Lista de la compra');
  await expect(rangeTitle(page)).toHaveText('Del 7 dic 2026 al 13 dic 2026');
  await expect(nav(page).getByRole('link', { name: 'Lista de la compra' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await expect(page.getByLabel('Desde')).toHaveValue('2026-12-07');
  await expect(page.getByLabel('Hasta')).toHaveValue('2026-12-13');

  await expect(lines(page)).toHaveCount(2);
  await expect(line(page, 'Arroz').getByTestId('shopping-total')).toHaveText('1,2 kg');
  await expect(line(page, 'Arroz').getByTestId('shopping-sources')).toHaveText(
    'Arroz blanco · Paella',
  );
  await expect(page.getByLabel('Cantidad de Arroz')).toHaveValue('1,2');
  await expect(page.getByLabel('Unidad de Arroz')).toHaveValue('kg');
  await expect(line(page, 'Huevo').getByTestId('shopping-total')).toHaveText('2 ud.');
  await expect(page.getByRole('checkbox', { name: 'Me falta Arroz' })).toBeChecked();
  await expect(counter(page)).toHaveText('2 de 2 ingredientes marcados');
});

test('the presets change the URL and the list', async ({ page }) => {
  await page.getByRole('button', { name: 'Semana que viene' }).click();
  await expect(page).toHaveURL(/\/lista-compra\?desde=2026-12-14&hasta=2026-12-20$/);
  await expect(rangeTitle(page)).toHaveText('Del 14 dic 2026 al 20 dic 2026');
  await expect(lines(page)).toHaveCount(1);
  await expect(line(page, 'Arroz').getByTestId('shopping-total')).toHaveText('1 kg');

  await page.getByRole('button', { name: 'Este mes' }).click();
  await expect(page).toHaveURL(/\/lista-compra\?desde=2026-12-01&hasta=2026-12-31$/);
  await expect(line(page, 'Arroz').getByTestId('shopping-total')).toHaveText('2,2 kg');
  await expect(line(page, 'Arroz').getByTestId('shopping-sources')).toHaveText(
    'Arroz blanco · Paella ×2',
  );
  await expect(lines(page)).toHaveCount(2);

  await page.getByRole('button', { name: 'Esta semana' }).click();
  await expect(page).toHaveURL(/\/lista-compra\?desde=2026-12-07&hasta=2026-12-13$/);
  await expect(line(page, 'Arroz').getByTestId('shopping-total')).toHaveText('1,2 kg');

  // The range of the URL survives a reload.
  await page.getByRole('button', { name: 'Semana que viene' }).click();
  await expect(lines(page)).toHaveCount(1);
  await page.reload();
  await waitForShoppingList(page);
  await expect(page.getByLabel('Desde')).toHaveValue('2026-12-14');
  await expect(line(page, 'Arroz').getByTestId('shopping-total')).toHaveText('1 kg');
});

test('an invalid range shows the alert, and a range without meals the empty state', async ({
  page,
}) => {
  await page.getByLabel('Desde').fill('2027-01-04');
  await expect(page).toHaveURL(/\/lista-compra\?desde=2027-01-04&hasta=2026-12-13$/);
  await expect(page.getByRole('alert')).toHaveText(
    'La fecha «Desde» no puede ser posterior a «Hasta».',
  );
  await expect(lines(page)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Copiar lista' })).toHaveCount(0);

  await page.getByLabel('Hasta').fill('2027-01-10');
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(rangeTitle(page)).toHaveText('Del 4 ene 2027 al 10 ene 2027');
  await expect(page.getByTestId('shopping-empty')).toContainText(
    'No hay platos planificados en estas fechas.',
  );
  await expect(lines(page)).toHaveCount(0);

  await page.getByRole('link', { name: 'Ir al calendario' }).click();
  await expect(page).toHaveURL(/\/calendario\?mes=2027-01$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Enero 2027');
});

test('unchecks a line, edits and resets a quantity, and keeps the marks for the same range', async ({
  page,
}) => {
  await page.getByRole('checkbox', { name: 'Me falta Huevo' }).uncheck();
  await expect(counter(page)).toHaveText('1 de 2 ingredientes marcados');

  const quantity = page.getByLabel('Cantidad de Arroz');
  const reset = page.getByRole('button', { name: 'Restablecer Arroz' });
  await expect(reset).toHaveCount(0);
  await quantity.fill('abc');
  await expect(page.getByRole('alert')).toHaveText(
    'Cantidad no válida: usa un número mayor que 0 con hasta 3 decimales.',
  );
  await expect(page.getByRole('button', { name: 'Copiar lista' })).toBeDisabled();
  await quantity.fill('300');
  await page.getByLabel('Unidad de Arroz').selectOption({ label: 'g' });
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(reset).toBeVisible();
  await expect(line(page, 'Arroz').getByTestId('shopping-total')).toHaveText('1,2 kg');

  await reset.click();
  await expect(quantity).toHaveValue('1,2');
  await expect(page.getByLabel('Unidad de Arroz')).toHaveValue('kg');
  await expect(reset).toHaveCount(0);

  // Leaving the page and coming back keeps marks and edits of the same range.
  await quantity.fill('0,5');
  await nav(page).getByRole('link', { name: 'Calendario' }).click();
  await waitForCalendar(page);
  await goToShoppingList(page);
  await expect(page.getByRole('checkbox', { name: 'Me falta Huevo' })).not.toBeChecked();
  await expect(page.getByRole('checkbox', { name: 'Me falta Arroz' })).toBeChecked();
  await expect(quantity).toHaveValue('0,5');
  await expect(reset).toBeVisible();
  await expect(counter(page)).toHaveText('1 de 2 ingredientes marcados');

  // Another range starts fresh.
  await page.getByRole('button', { name: 'Este mes' }).click();
  await expect(counter(page)).toHaveText('2 de 2 ingredientes marcados');
  await expect(quantity).toHaveValue('2,2');

  // Reloading the app resets the marks.
  await page.getByRole('button', { name: 'Esta semana' }).click();
  await expect(counter(page)).toHaveText('1 de 2 ingredientes marcados');
  await page.reload();
  await waitForShoppingList(page);
  await expect(counter(page)).toHaveText('2 de 2 ingredientes marcados');
  await expect(quantity).toHaveValue('1,2');
});

test('"Copiar lista" copies the checked lines with the edited quantities', async ({ page }) => {
  const copy = page.getByRole('button', { name: 'Copiar lista' });

  await copy.click();
  await expect(page.getByRole('status')).toHaveText('Lista copiada.');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    'Lista de la compra — Del 7 dic 2026 al 13 dic 2026\n- Arroz: 1,2 kg\n- Huevo: 2 ud.',
  );

  await page.getByRole('checkbox', { name: 'Me falta Huevo' }).uncheck();
  await expect(page.getByRole('status')).toHaveText('');
  await page.getByLabel('Cantidad de Arroz').fill('750');
  await page.getByLabel('Unidad de Arroz').selectOption({ label: 'g' });
  await copy.click();
  await expect(page.getByRole('status')).toHaveText('Lista copiada.');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    'Lista de la compra — Del 7 dic 2026 al 13 dic 2026\n- Arroz: 750 g',
  );
  await expect(page.getByRole('textbox', { name: 'Texto de la lista' })).toHaveCount(0);

  await page.getByRole('button', { name: 'Desmarcar todo' }).click();
  await expect(copy).toBeDisabled();
  await page.getByRole('button', { name: 'Marcar todo', exact: true }).click();
  await expect(counter(page)).toHaveText('2 de 2 ingredientes marcados');
  await expect(copy).toBeEnabled();
});

test('"Imprimir" prints the title and only the checked lines, with the edited quantity', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const counter = window as unknown as { printCalls: number };
    counter.printCalls = 0;
    window.print = () => {
      counter.printCalls += 1;
    };
  });
  await page.reload();
  await waitForShoppingList(page);
  const printRows = page.getByTestId('shopping-print-line');
  const print = page.getByRole('button', { name: 'Imprimir' });

  // On screen the print block is not shown.
  await expect(printRows).toHaveCount(2);
  await expect(page.getByTestId('shopping-print')).toBeHidden();

  await page.getByRole('button', { name: 'Desmarcar todo' }).click();
  await expect(print).toBeDisabled();
  await page.getByRole('button', { name: 'Marcar todo', exact: true }).click();
  await expect(counter(page)).toHaveText('2 de 2 ingredientes marcados');

  await page.getByRole('checkbox', { name: 'Me falta Huevo' }).uncheck();
  await expect(counter(page)).toHaveText('1 de 2 ingredientes marcados');
  await page.getByLabel('Cantidad de Arroz').fill('1,5');
  await expect(print).toBeEnabled();
  await print.click();
  expect(await page.evaluate(() => (window as unknown as { printCalls: number }).printCalls)).toBe(
    1,
  );

  await page.emulateMedia({ media: 'print' });

  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(rangeTitle(page)).toBeVisible();
  await expect(rangeTitle(page)).toHaveText('Del 7 dic 2026 al 13 dic 2026');
  await expect(page.locator('.shell__nav')).toBeHidden();
  await expect(page.locator('.shopping__range')).toBeHidden();
  await expect(page.locator('.shopping__list')).toBeHidden();
  await expect(page.locator('.shopping__footer')).toBeHidden();
  await expect(printRows).toHaveText(['Arroz — 1,5 kg']);
  await expect(printRows.first()).toBeVisible();
  await expect(printRows.first().locator('.shopping__print-box')).toBeVisible();
  await expect(page.getByTestId('shopping-print').locator('input')).toHaveCount(0);

  // Portrait, even though the calendar (landscape) was visited before.
  expect(
    await page.evaluate(() =>
      Array.from(document.styleSheets)
        .flatMap((sheet) => Array.from(sheet.cssRules))
        .filter((rule): rule is CSSPageRule => rule instanceof CSSPageRule)
        .map((rule) => rule.style.getPropertyValue('size')),
    ),
  ).toEqual(['a4']);
});
