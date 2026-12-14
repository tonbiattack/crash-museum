import { expect, test } from '@playwright/test';

test('museum loads, switches language, and opens the how-to-play page', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: '博物館' })).toBeVisible();

  await page.getByRole('button', { name: 'English に切り替える' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Museum' })).toBeVisible();

  await page.getByRole('link', { name: 'How to play' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'How to play' })).toBeVisible();
  await expect(page).toHaveTitle(/How to play/);
});

test('deep links are served by the SPA fallback', async ({ page }) => {
  await page.goto('/no/such/route');
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    /ページが見つかりません|Page not found/,
  );
  await page.getByRole('link', { name: /博物館へ戻る|Back to the museum/ }).click();
  await expect(page).toHaveURL(/\/$/);
});
