import { expect, Locator, Page, test } from '@playwright/test';

const dishRows = (page: Page): Locator => page.getByTestId('dish-row');
const dishRow = (page: Page, name: string): Locator => dishRows(page).filter({ hasText: name });
const ingredientRows = (page: Page): Locator => page.getByTestId('ingredient-row');
const ingredientRow = (page: Page, name: string): Locator =>
  ingredientRows(page).filter({ hasText: name });
const newDishForm = (page: Page): Locator => page.getByRole('form', { name: 'Nuevo plato' });

async function addIngredient(page: Page, name: string, unitType?: string): Promise<void> {
  const form = page.getByRole('form', { name: 'Nuevo ingrediente' });
  await form.getByLabel('Nombre').fill(name);
  if (unitType) await form.getByLabel('Tipo de unidad').selectOption({ label: unitType });
  await form.getByRole('button', { name: 'Añadir' }).click();
  await expect(ingredientRow(page, name)).toBeVisible();
}

async function goToIngredients(page: Page): Promise<void> {
  await page.getByRole('navigation').getByRole('link', { name: 'Ingredientes' }).click();
  await expect(page.getByRole('heading', { name: 'Ingredientes' })).toBeVisible();
  // Wait for the first render (rows or empty state) before typing, see the ingredients spec.
  await expect(
    ingredientRows(page).or(page.getByTestId('ingredients-empty')).first(),
  ).toBeVisible();
}

async function goToDishes(page: Page): Promise<void> {
  await page.getByRole('navigation').getByRole('link', { name: 'Platos' }).click();
  await expect(page).toHaveURL(/\/platos$/);
  await waitForDishesContent(page);
}

/** /platos renders its content only after both catalogs load; text typed before is lost. */
async function waitForDishesContent(page: Page): Promise<void> {
  await expect(
    dishRows(page)
      .or(page.getByTestId('dishes-empty'))
      .or(page.getByTestId('dishes-no-ingredients'))
      .first(),
  ).toBeVisible();
}

async function addLine(
  form: Locator,
  ingredient: string,
  quantity: string,
  unit?: string,
): Promise<void> {
  // By role: getByLabel on a wrapping <label> also matches the text of the select's options.
  await form
    .getByRole('combobox', { name: 'Ingrediente', exact: true })
    .selectOption({ label: ingredient });
  await form.getByRole('textbox', { name: 'Cantidad', exact: true }).fill(quantity);
  if (unit)
    await form.getByRole('combobox', { name: 'Unidad', exact: true }).selectOption({ label: unit });
  await form.getByRole('button', { name: 'Añadir ingrediente' }).click();
  await expect(form.getByLabel(`Cantidad de ${ingredient}`)).toBeVisible();
}

async function createDish(
  page: Page,
  name: string,
  lines: { ingredient: string; quantity: string; unit?: string }[],
): Promise<void> {
  const form = newDishForm(page);
  await form.getByLabel('Nombre').fill(name);
  for (const line of lines) await addLine(form, line.ingredient, line.quantity, line.unit);
  await form.getByRole('button', { name: 'Guardar' }).click();
}

/** Creates "Arroz" (mass) and "Tomate" (units) and the dish "Paella" using both. */
async function seedPaella(page: Page): Promise<void> {
  await addIngredient(page, 'Arroz');
  await addIngredient(page, 'Tomate', 'Unidades');
  await goToDishes(page);
  await createDish(page, 'Paella', [
    { ingredient: 'Arroz', quantity: '0,5', unit: 'kg' },
    { ingredient: 'Tomate', quantity: '2' },
  ]);
  await expect(dishRow(page, 'Paella')).toContainText('Arroz 0,5 kg · Tomate 2 ud.');
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await goToIngredients(page);
  await expect(page.getByTestId('ingredients-empty')).toBeVisible();
});

test('asks to create ingredients first when the catalog is empty', async ({ page }) => {
  await goToDishes(page);

  const notice = page.getByTestId('dishes-no-ingredients');
  await expect(notice).toHaveText('Primero crea ingredientes.');
  await expect(newDishForm(page)).toHaveCount(0);

  await notice.getByRole('link', { name: 'crea ingredientes' }).click();
  await expect(page).toHaveURL(/\/ingredientes$/);
});

test('creates a dish with two ingredients accepting "0,5"', async ({ page }) => {
  await addIngredient(page, 'Tomate', 'Unidades');
  await addIngredient(page, 'Arroz');
  await goToDishes(page);
  await expect(page.getByTestId('dishes-empty')).toHaveText('Todavía no hay platos.');

  await createDish(page, 'Paella', [
    { ingredient: 'Arroz', quantity: '0,5', unit: 'kg' },
    { ingredient: 'Tomate', quantity: '2' },
  ]);

  await expect(dishRows(page)).toHaveCount(1);
  await expect(dishRows(page)).toContainText('Paella');
  await expect(dishRows(page).getByTestId('dish-summary')).toHaveText(
    'Arroz 0,5 kg · Tomate 2 ud.',
  );
  await expect(page.getByTestId('dishes-empty')).toHaveCount(0);
  // The form is reset for the next dish.
  await expect(newDishForm(page).getByLabel('Nombre')).toHaveValue('');
  await expect(newDishForm(page).getByTestId('dish-line')).toHaveCount(0);
});

test('rejects "paella" after "Paella" as a duplicate', async ({ page }) => {
  await seedPaella(page);

  await createDish(page, 'paella', [{ ingredient: 'Arroz', quantity: '1' }]);

  await expect(page.getByTestId('name-error')).toHaveText('Ya existe un plato con ese nombre.');
  await expect(dishRows(page)).toHaveCount(1);
  await expect(dishRows(page)).toContainText('Paella');
});

test('edits the quantity, unit and lines of a dish', async ({ page }) => {
  await addIngredient(page, 'Leche', 'Volumen (ml, l)');
  await seedPaella(page);

  await dishRow(page, 'Paella').getByRole('button', { name: 'Editar' }).click();
  const form = page.getByRole('form', { name: 'Editar «Paella»' });
  await expect(form.getByTestId('dish-line')).toHaveCount(2);
  await form.getByLabel('Cantidad de Arroz').fill('200');
  await form.getByLabel('Unidad de Arroz').selectOption({ label: 'g' });
  await form.getByRole('button', { name: 'Quitar Tomate' }).click();
  await expect(form.getByTestId('dish-line')).toHaveCount(1);
  await addLine(form, 'Leche', '1,25', 'l');
  await form.getByRole('button', { name: 'Guardar' }).click();

  await expect(newDishForm(page)).toBeVisible();
  await expect(dishRows(page)).toHaveCount(1);
  await expect(dishRow(page, 'Paella').getByTestId('dish-summary')).toHaveText(
    'Arroz 200 g · Leche 1,25 l',
  );
});

test('shows the new name of a renamed ingredient in the dish', async ({ page }) => {
  await seedPaella(page);
  await goToIngredients(page);

  await ingredientRow(page, 'Arroz').getByRole('button', { name: 'Editar' }).click();
  const editForm = page.getByRole('form', { name: 'Editar Arroz' });
  await editForm.getByLabel('Nombre').fill('Arroz bomba');
  await editForm.getByRole('button', { name: 'Guardar' }).click();
  await expect(ingredientRow(page, 'Arroz bomba')).toBeVisible();

  await goToDishes(page);
  await expect(dishRow(page, 'Paella').getByTestId('dish-summary')).toHaveText(
    'Arroz bomba 0,5 kg · Tomate 2 ud.',
  );
});

test('blocks deleting an ingredient used by a dish', async ({ page }) => {
  await seedPaella(page);
  await goToIngredients(page);
  const dialog = page.getByRole('dialog');

  await ingredientRow(page, 'Arroz').getByRole('button', { name: 'Eliminar' }).click();
  await expect(dialog).toContainText('¿Eliminar «Arroz»?');
  await dialog.getByRole('button', { name: 'Eliminar' }).click();

  await expect(dialog).toBeHidden();
  await expect(page.getByTestId('ingredient-in-use')).toHaveText(
    'No se puede eliminar «Arroz»: lo usan estos platos: Paella.',
  );
  await expect(ingredientRows(page)).toHaveCount(2);
  await expect(ingredientRow(page, 'Arroz')).toBeVisible();
});

test('blocks changing the unit type of an ingredient used by a dish', async ({ page }) => {
  await seedPaella(page);
  await goToIngredients(page);

  await ingredientRow(page, 'Arroz').getByRole('button', { name: 'Editar' }).click();
  const editForm = page.getByRole('form', { name: 'Editar Arroz' });
  await editForm.getByLabel('Tipo de unidad').selectOption({ label: 'Unidades' });
  await editForm.getByRole('button', { name: 'Guardar' }).click();

  await expect(editForm.getByTestId('unit-type-in-use')).toHaveText(
    'No se puede cambiar el tipo de unidad de «Arroz»: lo usan estos platos: Paella.',
  );
  await editForm.getByRole('button', { name: 'Cancelar' }).click();
  await expect(ingredientRow(page, 'Arroz')).toContainText('Peso (g, kg)');
});

test('allows deleting the ingredient after deleting the dish that used it', async ({ page }) => {
  await seedPaella(page);
  const dialog = page.getByRole('dialog');

  await dishRow(page, 'Paella').getByRole('button', { name: 'Eliminar' }).click();
  await expect(dialog).toContainText('¿Eliminar el plato «Paella»?');
  await dialog.getByRole('button', { name: 'Eliminar' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByTestId('dishes-empty')).toHaveText('Todavía no hay platos.');

  await goToIngredients(page);
  await ingredientRow(page, 'Arroz').getByRole('button', { name: 'Eliminar' }).click();
  await dialog.getByRole('button', { name: 'Eliminar' }).click();

  await expect(dialog).toBeHidden();
  await expect(ingredientRows(page)).toHaveCount(1);
  await expect(ingredientRows(page)).toContainText('Tomate');
  await expect(page.getByTestId('ingredient-in-use')).toHaveCount(0);
});

test('keeps the dishes after a page reload', async ({ page }) => {
  await seedPaella(page);

  await page.reload();
  await waitForDishesContent(page);

  await expect(dishRows(page)).toHaveCount(1);
  await expect(dishRow(page, 'Paella').getByTestId('dish-summary')).toHaveText(
    'Arroz 0,5 kg · Tomate 2 ud.',
  );
});
