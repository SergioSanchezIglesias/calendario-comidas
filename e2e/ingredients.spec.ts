import { expect, Locator, Page, test } from '@playwright/test';

const rows = (page: Page): Locator => page.getByTestId('ingredient-row');
const row = (page: Page, name: string): Locator => rows(page).filter({ hasText: name });

async function addIngredient(page: Page, name: string, unitType?: string): Promise<void> {
  const form = page.getByRole('form', { name: 'Nuevo ingrediente' });
  await form.getByLabel('Nombre').fill(name);
  if (unitType) await form.getByLabel('Tipo de unidad').selectOption({ label: unitType });
  await form.getByRole('button', { name: 'Añadir' }).click();
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Ingredientes' }).click();
  await expect(page.getByRole('heading', { name: 'Ingredientes' })).toBeVisible();
  // The empty state appears with the first render of the page; text typed before it would be
  // overwritten when the form binds its initial value.
  await expect(page.getByText('Todavía no hay ingredientes.')).toBeVisible();
});

test('navigates between calendar and ingredients marking the active link', async ({ page }) => {
  const nav = page.getByRole('navigation');

  await expect(page).toHaveURL(/\/ingredientes$/);
  await expect(nav.getByRole('link', { name: 'Ingredientes' })).toHaveAttribute('aria-current', 'page');
  await expect(nav.getByRole('link', { name: 'Calendario' })).not.toHaveAttribute('aria-current');

  await nav.getByRole('link', { name: 'Calendario' }).click();

  await expect(page.getByTestId('storage-engine')).toHaveText('browser');
  await expect(nav.getByRole('link', { name: 'Calendario' })).toHaveAttribute('aria-current', 'page');
  await expect(nav.getByRole('link', { name: 'Ingredientes' })).not.toHaveAttribute('aria-current');
});

test('creates two ingredients and lists them sorted', async ({ page }) => {
  await addIngredient(page, 'Tomate', 'Unidades');
  await addIngredient(page, 'Arroz');

  await expect(rows(page)).toHaveCount(2);
  await expect(rows(page).nth(0)).toContainText('Arroz');
  await expect(rows(page).nth(0)).toContainText('Peso (g, kg)');
  await expect(rows(page).nth(1)).toContainText('Tomate');
  await expect(rows(page).nth(1)).toContainText('Unidades');
  await expect(page.getByText('Todavía no hay ingredientes.')).toHaveCount(0);
});

test('rejects "azucar" after "Azúcar" as a duplicate', async ({ page }) => {
  await addIngredient(page, 'Azúcar');
  await addIngredient(page, 'azucar');

  await expect(page.getByText('Ya existe un ingrediente con ese nombre.')).toBeVisible();
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page)).toContainText('Azúcar');
});

test('accepts "Pina" after "Piña", because "ñ" is a letter of its own', async ({ page }) => {
  await addIngredient(page, 'Piña');
  await expect(rows(page)).toHaveCount(1);
  await addIngredient(page, 'Pina');

  await expect(rows(page)).toHaveCount(2);
  await expect(row(page, 'Piña')).toHaveCount(1);
  await expect(row(page, 'Pina')).toHaveCount(1);
  await expect(page.getByText('Ya existe un ingrediente con ese nombre.')).toHaveCount(0);
});

test('a double click on "Añadir" creates one ingredient and shows no validation message', async ({
  page,
}) => {
  const form = page.getByRole('form', { name: 'Nuevo ingrediente' });
  await form.getByLabel('Nombre').fill('Lentejas');

  await form.getByRole('button', { name: 'Añadir' }).dblclick();

  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page)).toContainText('Lentejas');
  await expect(form.getByLabel('Nombre')).toHaveValue('');
  await expect(form.getByRole('button', { name: 'Añadir' })).toBeEnabled();
  await expect(page.getByTestId('name-error')).toHaveCount(0);

  await page.reload();
  await expect(rows(page)).toHaveCount(1);
});

test('edits the name and unit type of an ingredient', async ({ page }) => {
  await addIngredient(page, 'Leche', 'Volumen (ml, l)');

  await row(page, 'Leche').getByRole('button', { name: 'Editar' }).click();
  const editForm = page.getByRole('form', { name: 'Editar Leche' });
  await editForm.getByLabel('Nombre').fill('Yogur');
  await editForm.getByLabel('Tipo de unidad').selectOption({ label: 'Unidades' });
  await editForm.getByRole('button', { name: 'Guardar' }).click();

  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page)).toContainText('Yogur');
  await expect(rows(page)).toContainText('Unidades');
  await expect(rows(page)).not.toContainText('Leche');
});

test('deletes an ingredient only after confirming', async ({ page }) => {
  await addIngredient(page, 'Sal');
  await addIngredient(page, 'Pimienta');
  const dialog = page.getByRole('dialog');

  await row(page, 'Sal').getByRole('button', { name: 'Eliminar' }).click();
  await expect(dialog).toContainText('¿Eliminar «Sal»?');
  await dialog.getByRole('button', { name: 'Cancelar' }).click();

  await expect(dialog).toBeHidden();
  await expect(rows(page)).toHaveCount(2);

  await row(page, 'Sal').getByRole('button', { name: 'Eliminar' }).click();
  await dialog.getByRole('button', { name: 'Eliminar' }).click();

  await expect(dialog).toBeHidden();
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page)).toContainText('Pimienta');
});

test('keeps the ingredients after a page reload', async ({ page }) => {
  await addIngredient(page, 'Harina');
  await addIngredient(page, 'Aceite', 'Volumen (ml, l)');

  await page.reload();

  await expect(rows(page)).toHaveCount(2);
  await expect(rows(page).nth(0)).toContainText('Aceite');
  await expect(rows(page).nth(0)).toContainText('Volumen (ml, l)');
  await expect(rows(page).nth(1)).toContainText('Harina');
});
