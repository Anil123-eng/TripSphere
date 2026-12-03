import { test, expect } from '@playwright/test';

test.use({ storageState: { cookies: [], origins: [] } });

test('search results page loads and returns properties for a destination', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel(/Destination/).fill('Malibu');
  await page.getByRole('button', { name: /Search/ }).click();
  await expect(page.getByText(/result/)).toBeVisible({ timeout: 10000 });
});
