import { expect, Locator, Page, test } from '@playwright/test';

const day = (page: Page, date: string): Locator =>
  page.locator(`[data-testid="calendar-day"][data-date="${date}"]`);
const planned = (page: Page, date: string): Locator => day(page, date).getByTestId('planned-meal');
const panelChips = (page: Page): Locator => page.getByTestId('dish-chip');
const panelChip = (page: Page, name: string): Locator => panelChips(page).filter({ hasText: name });
const nav = (page: Page): Locator => page.getByRole('navigation');

/** The calendar draws the grid at once, but the panel only after the dishes load. */
async function waitForCalendar(page: Page): Promise<void> {
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(panelChips(page).or(page.getByTestId('calendar-no-dishes')).first()).toBeVisible();
}

async function goToCalendar(page: Page): Promise<void> {
  await nav(page).getByRole('link', { name: 'Calendario' }).click();
  await expect(page).toHaveURL(/\/calendario/);
  await waitForCalendar(page);
}

async function goToDishes(page: Page): Promise<void> {
  await nav(page).getByRole('link', { name: 'Platos' }).click();
  await expect(page).toHaveURL(/\/platos$/);
  // /platos renders its content only after both catalogs load; text typed before is lost.
  await expect(
    page
      .getByTestId('dish-row')
      .or(page.getByTestId('dishes-empty'))
      .or(page.getByTestId('dishes-no-ingredients'))
      .first(),
  ).toBeVisible();
}

/** Creates the ingredient "Arroz" and one dish per name, through the pages. */
async function seedDishes(page: Page, ...names: string[]): Promise<void> {
  await nav(page).getByRole('link', { name: 'Ingredientes' }).click();
  await expect(page.getByTestId('ingredients-empty')).toBeVisible();
  const ingredientForm = page.getByRole('form', { name: 'Nuevo ingrediente' });
  await ingredientForm.getByLabel('Nombre').fill('Arroz');
  await ingredientForm.getByRole('button', { name: 'Añadir' }).click();
  await expect(page.getByTestId('ingredient-row')).toHaveCount(1);

  await goToDishes(page);
  for (const name of names) {
    const form = page.getByRole('form', { name: 'Nuevo plato' });
    await form.getByLabel('Nombre').fill(name);
    await form.getByRole('textbox', { name: 'Cantidad', exact: true }).fill('100');
    await form.getByRole('button', { name: 'Añadir ingrediente' }).click();
    await expect(form.getByLabel('Cantidad de Arroz')).toBeVisible();
    await form.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByTestId('dish-row').filter({ hasText: name })).toBeVisible();
  }
}

/**
 * Drags with explicit mouse steps: the CDK starts a drag only after the pointer moves a few
 * pixels with the button down, and follows `mousemove` events, not a synthetic drop.
 */
async function dragTo(
  page: Page,
  source: Locator,
  target: Locator | { x: number; y: number },
  whileOver?: () => Promise<void>,
): Promise<void> {
  await source.hover();
  const from = (await source.boundingBox())!;
  let to: { x: number; y: number };
  if ('x' in target) {
    to = target;
  } else {
    await target.scrollIntoViewIfNeeded();
    const box = (await target.boundingBox())!;
    to = { x: box.x + box.width / 2, y: box.y + box.height * 0.7 };
  }
  await page.mouse.down();
  await page.mouse.move(from.x + from.width / 2 + 6, from.y + from.height / 2 + 6, { steps: 3 });
  await page.mouse.move(to.x, to.y, { steps: 12 });
  await page.mouse.move(to.x + 2, to.y + 2, { steps: 2 });
  await whileOver?.();
  await page.mouse.up();
  // The chip that follows the pointer is removed once the drop has finished.
  await expect(page.locator('.cdk-drag-preview')).toHaveCount(0);
}

test.beforeEach(async ({ page }) => {
  // Wednesday 9 December 2026, so "today" and the visible month never depend on the real date.
  await page.clock.setFixedTime(new Date(2026, 11, 9, 12, 0, 0));
  await page.goto('/');
  await waitForCalendar(page);
});

test('lands on the calendar, with the navigation and the storage engine in the shell', async ({
  page,
}) => {
  await expect(page).toHaveURL(/\/calendario$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Diciembre 2026');
  await expect(nav(page)).toContainText('Calendario de Comidas');
  await expect(nav(page).getByRole('link')).toHaveText([
    'Calendario',
    'Lista de la compra',
    'Platos',
    'Ingredientes',
  ]);
  await expect(nav(page).getByRole('link', { name: 'Calendario' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await expect(nav(page).getByRole('link', { name: 'Platos' })).not.toHaveAttribute('aria-current');
  await expect(nav(page).getByTestId('storage-engine')).toHaveText('browser');
  await expect(nav(page)).toContainText('Almacenamiento: browser');
  await expect(page.getByTestId('storage-error')).toHaveCount(0);
});

test('shows the days of the month with the weekdays, the blanks and today', async ({ page }) => {
  await expect(page.getByTestId('calendar-weekday')).toHaveText([
    'Lun',
    'Mar',
    'Mié',
    'Jue',
    'Vie',
    'Sáb',
    'Dom',
  ]);
  await expect(page.getByTestId('calendar-day')).toHaveCount(31);
  await expect(page.getByTestId('calendar-blank')).toHaveCount(4);
  await expect(day(page, '2026-12-09')).toHaveAttribute('aria-current', 'date');
  await expect(page.locator('[data-testid="calendar-day"][aria-current]')).toHaveCount(1);
});

test('offers to create dishes when there are none', async ({ page }) => {
  const empty = page.getByTestId('calendar-no-dishes');
  await expect(empty).toContainText('Todavía no hay platos.');
  await expect(page.getByText('Arrastra un plato a un día del calendario.')).toBeVisible();

  await empty.getByRole('link').click();

  await expect(page).toHaveURL(/\/platos$/);
});

test('plans a dish by dragging it from the panel, once per day', async ({ page }) => {
  await seedDishes(page, 'Tortilla', 'Paella');
  await goToCalendar(page);
  await expect(panelChips(page)).toHaveText(['Paella', 'Tortilla']);

  await dragTo(page, panelChip(page, 'Tortilla'), day(page, '2026-12-09'), async () => {
    // The day under the pointer is marked as the drop target, and only that day.
    await expect(day(page, '2026-12-09')).toHaveClass(/month-grid__day--drop-target/);
    await expect(page.locator('.month-grid__day--drop-target')).toHaveCount(1);
    await expect(page.locator('.cdk-drag-preview')).toHaveText('Tortilla');
  });

  await expect(planned(page, '2026-12-09')).toHaveText(['Tortilla']);
  await expect(page.locator('.month-grid__day--drop-target')).toHaveCount(0);
  // Copy, not move: the panel keeps its chip.
  await expect(panelChips(page)).toHaveText(['Paella', 'Tortilla']);

  await dragTo(page, panelChip(page, 'Tortilla'), day(page, '2026-12-09'));
  await expect(planned(page, '2026-12-09')).toHaveText(['Tortilla']);

  // Another dish on the same day goes after it, and the same dish fits on another day.
  await dragTo(page, panelChip(page, 'Paella'), day(page, '2026-12-09'));
  await dragTo(page, panelChip(page, 'Tortilla'), day(page, '2026-12-24'));
  await expect(planned(page, '2026-12-09')).toHaveText(['Tortilla', 'Paella']);
  await expect(planned(page, '2026-12-24')).toHaveText(['Tortilla']);
  await expect(page.getByTestId('planned-meal')).toHaveCount(3);
});

test('moves a planned meal to another day, and nowhere when dropped on its day or outside', async ({
  page,
}) => {
  await seedDishes(page, 'Tortilla', 'Paella');
  await goToCalendar(page);
  await dragTo(page, panelChip(page, 'Tortilla'), day(page, '2026-12-09'));
  await dragTo(page, panelChip(page, 'Paella'), day(page, '2026-12-11'));
  await expect(page.getByTestId('planned-meal')).toHaveCount(2);

  await dragTo(page, planned(page, '2026-12-09'), day(page, '2026-12-11'));
  await expect(planned(page, '2026-12-09')).toHaveCount(0);
  await expect(planned(page, '2026-12-11')).toHaveText(['Paella', 'Tortilla']);

  // On its own day.
  await dragTo(page, planned(page, '2026-12-11').first(), day(page, '2026-12-11'));
  await expect(planned(page, '2026-12-11')).toHaveText(['Paella', 'Tortilla']);

  // Outside any day: over the month title, after passing over other days.
  const title = (await page.getByRole('heading', { level: 1 }).boundingBox())!;
  await dragTo(page, planned(page, '2026-12-11').first(), {
    x: title.x + title.width / 2,
    y: title.y + title.height / 2,
  });
  await expect(planned(page, '2026-12-11')).toHaveText(['Paella', 'Tortilla']);
  await expect(page.getByTestId('planned-meal')).toHaveCount(2);

  // The panel is not a drop target.
  await dragTo(page, planned(page, '2026-12-11').first(), panelChip(page, 'Paella'));
  await expect(planned(page, '2026-12-11')).toHaveText(['Paella', 'Tortilla']);
  await expect(panelChips(page)).toHaveText(['Paella', 'Tortilla']);

  // A day that already has the dish keeps a single copy, and the meal stays where it was.
  await dragTo(page, panelChip(page, 'Tortilla'), day(page, '2026-12-15'));
  await dragTo(page, planned(page, '2026-12-15'), day(page, '2026-12-11'));
  await expect(planned(page, '2026-12-11')).toHaveText(['Paella', 'Tortilla']);
  await expect(planned(page, '2026-12-15')).toHaveText(['Tortilla']);
});

test('removes a planned meal with its button', async ({ page }) => {
  await seedDishes(page, 'Tortilla', 'Paella');
  await goToCalendar(page);
  await dragTo(page, panelChip(page, 'Tortilla'), day(page, '2026-12-09'));
  await dragTo(page, panelChip(page, 'Paella'), day(page, '2026-12-09'));

  await page.getByRole('button', { name: 'Quitar Tortilla del 9 de diciembre' }).click();

  await expect(planned(page, '2026-12-09')).toHaveText(['Paella']);
  await expect(panelChips(page)).toHaveText(['Paella', 'Tortilla']);
});

test('navigates to the next and previous month and back with "Hoy"', async ({ page }) => {
  const title = page.getByRole('heading', { level: 1 });

  await page.getByRole('button', { name: 'Mes siguiente' }).click();
  await expect(title).toHaveText('Enero 2027');
  await expect(page).toHaveURL(/\/calendario\?mes=2027-01$/);
  await expect(page.getByTestId('calendar-day')).toHaveCount(31);
  await expect(page.locator('[data-testid="calendar-day"][aria-current]')).toHaveCount(0);

  await page.getByRole('button', { name: 'Mes siguiente' }).click();
  await expect(title).toHaveText('Febrero 2027');
  await expect(page.getByTestId('calendar-day')).toHaveCount(28);
  await expect(page.getByTestId('calendar-blank')).toHaveCount(0);

  await page.getByRole('button', { name: 'Mes anterior' }).click();
  await page.getByRole('button', { name: 'Mes anterior' }).click();
  await page.getByRole('button', { name: 'Mes anterior' }).click();
  await expect(title).toHaveText('Noviembre 2026');
  await expect(page).toHaveURL(/\/calendario\?mes=2026-11$/);
  await expect(page.getByTestId('calendar-day')).toHaveCount(30);

  await page.getByRole('button', { name: 'Hoy', exact: true }).click();
  await expect(title).toHaveText('Diciembre 2026');
  await expect(page).toHaveURL(/\/calendario\?mes=2026-12$/);
  await expect(day(page, '2026-12-09')).toHaveAttribute('aria-current', 'date');

  await page.goBack();
  await expect(title).toHaveText('Noviembre 2026');
});

test('keeps the plan and the visible month after a reload', async ({ page }) => {
  await seedDishes(page, 'Tortilla');
  await goToCalendar(page);
  await dragTo(page, panelChip(page, 'Tortilla'), day(page, '2026-12-09'));
  await page.getByRole('button', { name: 'Mes siguiente' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Enero 2027');
  await dragTo(page, panelChip(page, 'Tortilla'), day(page, '2027-01-31'));
  await expect(planned(page, '2027-01-31')).toHaveText(['Tortilla']);

  await page.reload();
  await waitForCalendar(page);

  await expect(page).toHaveURL(/\/calendario\?mes=2027-01$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Enero 2027');
  await expect(planned(page, '2027-01-31')).toHaveText(['Tortilla']);
  await expect(page.getByTestId('planned-meal')).toHaveCount(1);

  await page.getByRole('button', { name: 'Mes anterior' }).click();
  await expect(planned(page, '2026-12-09')).toHaveText(['Tortilla']);
});

test('filters the panel with the search, ignoring case and accents', async ({ page }) => {
  await seedDishes(page, 'Puré de patata', 'Paella', 'Tortilla');
  await goToCalendar(page);
  const search = page.getByRole('searchbox', { name: 'Buscar plato' });

  await search.fill('PURE');
  await expect(panelChips(page)).toHaveText(['Puré de patata']);

  // A filtered chip can still be dragged.
  await dragTo(page, panelChip(page, 'Puré de patata'), day(page, '2026-12-01'));
  await expect(planned(page, '2026-12-01')).toHaveText(['Puré de patata']);

  await search.fill('zzz');
  await expect(panelChips(page)).toHaveCount(0);

  await search.fill('');
  await expect(panelChips(page)).toHaveText(['Paella', 'Puré de patata', 'Tortilla']);
});

test('shows the new name of a renamed dish in the calendar', async ({ page }) => {
  await seedDishes(page, 'Tortilla');
  await goToCalendar(page);
  await dragTo(page, panelChip(page, 'Tortilla'), day(page, '2026-12-09'));
  await expect(planned(page, '2026-12-09')).toHaveText(['Tortilla']);

  await goToDishes(page);
  await page.getByTestId('dish-row').getByRole('button', { name: 'Editar' }).click();
  const form = page.getByRole('form', { name: 'Editar «Tortilla»' });
  await form.getByLabel('Nombre').fill('Tortilla de patatas');
  await form.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByTestId('dish-name')).toHaveText('Tortilla de patatas');

  await goToCalendar(page);

  await expect(planned(page, '2026-12-09')).toHaveText(['Tortilla de patatas']);
  await expect(
    page.getByRole('button', { name: 'Quitar Tortilla de patatas del 9 de diciembre' }),
  ).toBeVisible();
  await expect(panelChips(page)).toHaveText(['Tortilla de patatas']);
});

test('warns when deleting a planned dish and removes it from the calendar', async ({ page }) => {
  await seedDishes(page, 'Tortilla', 'Paella');
  await goToCalendar(page);
  await dragTo(page, panelChip(page, 'Tortilla'), day(page, '2026-12-09'));
  await dragTo(page, panelChip(page, 'Tortilla'), day(page, '2026-12-10'));
  await dragTo(page, panelChip(page, 'Paella'), day(page, '2026-12-10'));
  await expect(page.getByTestId('planned-meal')).toHaveCount(3);

  await goToDishes(page);
  const dialog = page.getByRole('dialog');

  // Cancelling keeps the dish and its days.
  await page
    .getByTestId('dish-row')
    .filter({ hasText: 'Tortilla' })
    .getByRole('button', { name: 'Eliminar' })
    .click();
  await expect(dialog).toContainText('¿Eliminar el plato «Tortilla»?');
  await expect(dialog.getByTestId('dish-planned-warning')).toHaveText(
    'Está en 2 días del calendario y se quitará de ellos.',
  );
  await dialog.getByRole('button', { name: 'Cancelar' }).click();
  await expect(page.getByTestId('dish-row')).toHaveCount(2);

  await page
    .getByTestId('dish-row')
    .filter({ hasText: 'Paella' })
    .getByRole('button', { name: 'Eliminar' })
    .click();
  await expect(dialog.getByTestId('dish-planned-warning')).toHaveText(
    'Está en 1 día del calendario y se quitará de ellos.',
  );
  await dialog.getByRole('button', { name: 'Cancelar' }).click();

  await page
    .getByTestId('dish-row')
    .filter({ hasText: 'Tortilla' })
    .getByRole('button', { name: 'Eliminar' })
    .click();
  await dialog.getByRole('button', { name: 'Eliminar' }).click();
  await expect(page.getByTestId('dish-row')).toHaveText([/Paella/]);

  await goToCalendar(page);

  await expect(planned(page, '2026-12-09')).toHaveCount(0);
  await expect(planned(page, '2026-12-10')).toHaveText(['Paella']);
  await expect(panelChips(page)).toHaveText(['Paella']);
});

/** Replaces `window.print` (no dialog in a test) and counts its calls. */
async function stubPrint(page: Page): Promise<() => Promise<number>> {
  await page.addInitScript(() => {
    const counter = window as unknown as { printCalls: number };
    counter.printCalls = 0;
    window.print = () => {
      counter.printCalls += 1;
    };
  });
  await page.reload();
  await waitForCalendar(page);
  return () => page.evaluate(() => (window as unknown as { printCalls: number }).printCalls);
}

test('"Imprimir" prints the visible month: only its title and the grid, names in full', async ({
  page,
}) => {
  const longName = 'Arroz caldoso con bogavante, alcachofas y ajetes tiernos de la huerta';
  await seedDishes(page, longName);
  await goToCalendar(page);
  await dragTo(page, panelChip(page, longName), day(page, '2026-12-16'));
  await expect(planned(page, '2026-12-16')).toHaveCount(1);
  const printCalls = await stubPrint(page);

  await page.getByRole('button', { name: 'Imprimir' }).click();
  expect(await printCalls()).toBe(1);

  const chipName = planned(page, '2026-12-16').locator('.chip__name');
  const isCut = (): Promise<boolean> =>
    chipName.evaluate((name) => name.scrollHeight > name.clientHeight);
  // On screen the name is clamped to two lines.
  expect(await isCut()).toBe(true);

  await page.emulateMedia({ media: 'print' });

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Diciembre 2026');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByTestId('calendar-weekday')).toHaveCount(7);
  await expect(page.getByTestId('calendar-day')).toHaveCount(31);
  await expect(day(page, '2026-12-16')).toBeVisible();
  await expect(page.locator('.shell__nav')).toBeHidden();
  await expect(page.locator('.calendar__panel')).toBeHidden();
  const buttons = page.locator('button');
  expect(await buttons.count()).toBeGreaterThan(4);
  for (const button of await buttons.all()) await expect(button).toBeHidden();

  await expect(chipName).toBeVisible();
  await expect(chipName).toHaveText(longName);
  expect(await isCut()).toBe(false);
  expect(
    await chipName.evaluate((name) => {
      const style = getComputedStyle(name);
      return [style.textOverflow, style.overflow, style.webkitLineClamp];
    }),
  ).toEqual(['clip', 'visible', 'none']);
  // Today is not highlighted on paper.
  expect(
    await day(page, '2026-12-09')
      .locator('.month-grid__number')
      .evaluate((number) => getComputedStyle(number).backgroundColor),
  ).toBe('rgba(0, 0, 0, 0)');
});

test('the calendar prints in landscape, and leaves no page rule behind on other pages', async ({
  page,
}) => {
  const pageSizes = (): Promise<string[]> =>
    page.evaluate(() =>
      Array.from(document.styleSheets)
        .flatMap((sheet) => Array.from(sheet.cssRules))
        .filter((rule): rule is CSSPageRule => rule instanceof CSSPageRule)
        .map((rule) => rule.style.getPropertyValue('size')),
    );

  expect(await pageSizes()).toEqual(['a4 landscape']);

  await nav(page).getByRole('link', { name: 'Lista de la compra' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Lista de la compra');
  // Chromium writes "A4 portrait" back as "a4": portrait is the default orientation.
  expect(await pageSizes()).toEqual(['a4']);

  await goToDishes(page);
  expect(await pageSizes()).toEqual([]);

  await goToCalendar(page);
  expect(await pageSizes()).toEqual(['a4 landscape']);
});
