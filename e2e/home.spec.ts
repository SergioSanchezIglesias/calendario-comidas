import { expect, test } from '@playwright/test';

test('shows the home page using browser storage', async ({ page }) => {
  await page.goto('/');

  await expect(page.getByRole('heading', { name: 'Calendario de Comidas' })).toBeVisible();
  await expect(page.getByTestId('storage-engine')).toHaveText('browser');
  await expect(page.getByTestId('storage-error')).toHaveCount(0);
});
